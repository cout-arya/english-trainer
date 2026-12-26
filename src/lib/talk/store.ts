import "server-only";
import { randomUUID } from "node:crypto";
import { Prisma } from "@/generated/prisma/client";
import { MENTOR, writeLesson } from "@/lib/ai/lesson";
import { analyseTalk } from "@/lib/ai/report";
import { connectGemini } from "@/lib/ai/gemini";
import { continueTalk, openWithMemory } from "@/lib/ai/talk";
import { db } from "@/lib/db";
import type { Day } from "@/lib/review";
import { assessWords } from "@/lib/speech/azure";
import { transcribe } from "@/lib/speech/deepgram";
import { DEFAULT_FILLERS, measureSpeech } from "@/lib/speech/metrics";
import { NothingHeard } from "@/lib/speech/nothing-heard";
import { connectVoice, speak } from "@/lib/speech/voice";
import type { Kind, Lesson, Mistake, ReportText, Sounds, SpokenAnswer } from "./report";
import { readSounds, withoutFillers } from "./sounds";
import { findPartner, findTopic, MAX_ANSWERS, TOPICS, type Partner, type TalkTurn, type Topic } from "./topics";
import { waitingRoom } from "./waiting";

export const VOICE_RATE = "-8%";
const MEMORIES_KEPT = 12;
/** Too little to report on. Corrections here would only discourage. */
const MIN_WORDS_TO_REPORT = 12;

export type StoredTurn = TalkTurn & SpokenAnswer;

export type Talk = {
  id: string;
  topic: Topic;
  partner: Partner;
  day: Day;
  ended: boolean;
  turns: StoredTurn[];
  /** What went well. */
  praise: string | null;
  mistakes: Mistake[];
  report: ReportText | null;
  lesson: Lesson | null;
};

export async function readTalk(userId: string, id: string): Promise<Talk | null> {
  const row = await db().conversation.findFirst({
    where: { id, userId },
    include: {
      turns: { orderBy: { position: "asc" } },
      corrections: { orderBy: [{ position: "asc" }, { createdAt: "asc" }] },
    },
  });
  if (!row) return null;
  return {
    id: row.id,
    topic: findTopic(row.topic) ?? TOPICS[0],
    partner: findPartner(row.partner),
    day: row.day,
    ended: Boolean(row.endedAt),
    praise: row.praise,
    turns: row.turns.map(({ id, speaker, text, starters, speechMs, words, longPauses, fillers, repeats, sounds }) => ({
      id, speaker: speaker as TalkTurn["speaker"], text, starters, speechMs, words, longPauses, fillers, repeats,
      sounds: sounds as Sounds | null,
    })),
    mistakes: row.corrections.map(({ id, turnId, kind, rule, said, better, reason }) => ({
      id, turnId, kind: kind as Kind, rule, said, better, reason,
    })),
    report: row.report as ReportText | null,
    lesson: row.lesson as Lesson | null,
  };
}

const spokenTurns = (talk: Talk) => talk.turns.filter((t) => t.speaker === "learner");

/** Starts a talk. The first line is ready at once unless there is a memory to use. */
export async function startTalk(
  userId: string,
  { topicId, partnerId, day }: { topicId: string; partnerId: string; day: Day },
): Promise<string> {
  const topic = findTopic(topicId) ?? TOPICS[0];
  const partner = findPartner(partnerId);
  const [memories, earlier] = await Promise.all([
    readMemories(userId),
    db().conversation.count({ where: { userId, topic: topic.id } }),
  ]);
  let opener: { text: string; starters: string[] } = topic.openers[earlier % topic.openers.length];
  if (memories.length) {
    opener = await openWithMemory({ partner, topic, memories }).catch(() => opener);
  }
  const { id } = await db().conversation.create({
    data: {
      userId,
      topic: topic.id,
      partner: partner.id,
      day,
      turns: { create: { position: 0, speaker: "partner", text: opener.text, starters: opener.starters } },
    },
  });
  return id;
}

type Prepared = {
  said: TalkTurn;
  measured: Pick<SpokenAnswer, "longPauses" | "fillers" | "repeats">;
  next: TalkTurn;
  position: number;
  last: boolean;
};

/** Replies made while the learner was pausing. */
const early = waitingRoom<Prepared | null>("replies", 60_000);
/** Voices already on their way from Azure. One that nobody plays is stopped. */
const voices = waitingRoom<ReadableStream<Uint8Array>>("voices", 60_000, (voice) => {
  voice.then((stream) => stream.cancel()).catch(() => {});
});

const ownKey = (userId: string, ...parts: string[]) => [userId, ...parts].join(" ");

/**
 * Writes down what the learner said and gets the partner's reply, without saving
 * them. The slow steps overlap, because a long wait would break the talk.
 */
async function prepareAnswer(
  userId: string,
  id: string,
  speech: ArrayBuffer,
  dropped?: AbortSignal,
): Promise<Prepared | null> {
  const heard = transcribe(speech);
  // Handled below. This stops a warning if the talk turns out to be over.
  heard.catch(() => {});
  connectGemini();
  connectVoice();
  const [talk, profile] = await Promise.all([
    readTalk(userId, id),
    db().profile.findUnique({ where: { userId }, select: { fillerWords: true } }),
  ]);
  if (!talk || talk.ended) return null;
  const { transcript, words } = await heard;
  dropped?.throwIfAborted();
  if (!transcript.trim()) throw new NothingHeard("I didn't hear any words. Take your time and try again.");
  const { speechMs, words: count, longPauses, fillers, repeats } = measureSpeech(words, profile?.fillerWords ?? DEFAULT_FILLERS);

  const last = spokenTurns(talk).length + 1 >= MAX_ANSWERS;
  const reply = await continueTalk({
    partner: talk.partner,
    topic: talk.topic,
    lines: [...talk.turns, { speaker: "learner", text: transcript }],
    last,
  });
  dropped?.throwIfAborted();
  const next: TalkTurn = {
    id: randomUUID(), speaker: "partner", text: reply.text, starters: last ? [] : reply.starters, speechMs: 0, words: 0,
  };
  // The browser asks for this voice as soon as it has the text.
  voices.put(ownKey(userId, next.id), speak(next.text, { voice: talk.partner.voice, rate: VOICE_RATE }));
  return {
    said: { id: randomUUID(), speaker: "learner", text: transcript, starters: [], speechMs, words: count },
    measured: { longPauses, fillers, repeats },
    next,
    position: talk.turns.length,
    last,
  };
}

/** Starts on a reply during a pause. `dropped` ends it if the learner goes on. */
export async function prepareEarly(
  userId: string,
  id: string,
  key: string,
  speech: ArrayBuffer,
  dropped: AbortSignal,
): Promise<void> {
  const work = prepareAnswer(userId, id, speech, dropped);
  early.put(ownKey(userId, id, key), work);
  // A problem here is not shown. The answer is then worked out again.
  await work.catch(() => {});
}

/** Saves what the learner said and the partner's reply. `key` names early work on it. */
export async function answerInTalk(
  userId: string,
  id: string,
  speech: ArrayBuffer,
  key?: string | null,
): Promise<{ turns: TalkTurn[]; last: boolean } | null> {
  const ready = key ? await early.take(ownKey(userId, id, key))?.catch(() => null) : null;
  const prepared = ready ?? (await prepareAnswer(userId, id, speech));
  if (!prepared) return null;
  const { said, measured, next, position, last } = prepared;
  // One statement, so both lines are saved or neither is.
  await db().turn.createMany({
    data: [
      { ...said, ...measured, conversationId: id, position },
      { ...next, conversationId: id, position: position + 1 },
    ],
  });
  return { turns: [said, next], last };
}

/** The voice for a reply, if it is already on its way. */
export const voiceOnItsWay = (userId: string, turnId: string) =>
  voices.take(ownKey(userId, turnId))?.catch(() => null) ?? null;

/** Ends a talk. Its report is made afterwards, and can be asked for again. */
export async function finishTalk(userId: string, id: string): Promise<void> {
  await db().conversation.updateMany({ where: { id, userId, endedAt: null }, data: { endedAt: new Date() } });
}

/** Checks how clearly one answer was said. The recording is not kept. */
export async function checkSounds(userId: string, id: string, turnId: string, wav: ArrayBuffer): Promise<boolean> {
  const turn = await db().turn.findFirst({
    where: { id: turnId, speaker: "learner", conversation: { id, userId } },
    select: { text: true, sounds: true },
  });
  if (!turn) return false;
  if (turn.sounds) return true;
  const sounds = readSounds(await assessWords(wav, withoutFillers(turn.text)));
  if (sounds) await db().turn.update({ where: { id: turnId }, data: { sounds } });
  return true;
}

export const enoughToReport = (turns: Pick<TalkTurn, "speaker" | "words">[]) =>
  turns.reduce((sum, t) => sum + (t.speaker === "learner" ? t.words : 0), 0) >= MIN_WORDS_TO_REPORT;

/** Finds every mistake in a finished talk and saves the report, once. */
export async function makeReport(userId: string, id: string): Promise<boolean> {
  const talk = await readTalk(userId, id);
  if (!talk?.ended || !enoughToReport(talk.turns)) return false;
  if (talk.report) return true;

  const { mistakes, natural, swaps, strengths, remember } = await analyseTalk(talk.turns);
  const report: ReportText = { natural, swaps };
  await db().$transaction(async (tx) => {
    // Only the first report counts, even if two were being made at once.
    const first = await tx.conversation.updateMany({
      where: { id, userId, report: { equals: Prisma.DbNull } },
      data: { report, praise: strengths.join(" ") },
    });
    if (!first.count) return;
    // Talks from before full reports had up to three corrections.
    await tx.correction.deleteMany({ where: { conversationId: id } });
    await tx.correction.createMany({
      data: mistakes.map((m, position) => ({ ...m, position, userId, conversationId: id })),
    });
    // Those older talks have already been remembered.
    if (talk.praise) return;
    await tx.memory.createMany({ data: remember.map((text) => ({ text, userId })) });
    const old = await tx.memory.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      skip: MEMORIES_KEPT,
      select: { id: true },
    });
    await tx.memory.deleteMany({ where: { id: { in: old.map((m) => m.id) } } });
  });
  return true;
}

/** Writes the mentor's lesson about a finished report, once. */
export async function makeLesson(userId: string, id: string): Promise<boolean> {
  const talk = await readTalk(userId, id);
  if (!talk?.report) return false;
  if (talk.lesson) return true;
  const lesson = await writeLesson({
    strengths: talk.praise ?? "",
    mistakes: talk.mistakes,
    text: talk.report,
    answers: spokenTurns(talk),
  });
  await db().conversation.updateMany({ where: { id, userId, lesson: { equals: Prisma.DbNull } }, data: { lesson } });
  return true;
}

export const readMemories = async (userId: string): Promise<string[]> =>
  (await db().memory.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, take: 6 })).map((m) => m.text);

export const forgetMemories = (userId: string) => db().memory.deleteMany({ where: { userId } });

export type PastTalk = {
  id: string;
  topic: string;
  day: Day;
  ended: boolean;
  speechMs: number;
  /** `null` until the report is ready. */
  mistakes: number | null;
};

/** Talks in which the learner said something, newest first. */
export async function pastTalks(userId: string, { take, skip = 0 }: { take: number; skip?: number }): Promise<PastTalk[]> {
  const rows = await db().conversation.findMany({
    where: { userId, turns: { some: { speaker: "learner" } } },
    orderBy: [{ startedAt: "desc" }, { id: "asc" }],
    take,
    skip,
    select: {
      id: true, topic: true, day: true, endedAt: true, report: true,
      turns: { where: { speaker: "learner" }, select: { speechMs: true } },
      _count: { select: { corrections: true } },
    },
  });
  return rows.map((row) => ({
    id: row.id,
    topic: (findTopic(row.topic) ?? TOPICS[0]).name,
    day: row.day,
    ended: Boolean(row.endedAt),
    speechMs: row.turns.reduce((sum, t) => sum + t.speechMs, 0),
    mistakes: row.report ? row._count.corrections : null,
  }));
}

export const VOICE_KINDS = ["turn", "correction", "natural", "lesson", "word"] as const;
export type VoiceKind = (typeof VOICE_KINDS)[number];

/** Text and voice for anything the app says aloud, only for its own learner. */
export async function spokenText(
  userId: string,
  kind: VoiceKind,
  id: string,
): Promise<{ text: string; voice: string } | null> {
  if (kind === "turn") {
    const turn = await db().turn.findFirst({
      where: { id, speaker: "partner", conversation: { userId } },
      include: { conversation: { select: { partner: true } } },
    });
    return turn && { text: turn.text, voice: findPartner(turn.conversation.partner).voice };
  }
  let text: string | undefined;
  if (kind === "correction") {
    text = (await db().correction.findFirst({ where: { id, userId } }))?.better;
  } else if (kind === "natural") {
    const turn = await db().turn.findFirst({
      where: { id, conversation: { userId } },
      select: { conversation: { select: { report: true } } },
    });
    text = (turn?.conversation.report as ReportText | null)?.natural[id];
  } else {
    // The mentor's parts and words are numbered: "talk id.2".
    const [talkId, number] = id.split(".");
    const talk = await db().conversation.findFirst({ where: { id: talkId, userId }, select: { lesson: true } });
    const lesson = talk?.lesson as Lesson | null | undefined;
    text = kind === "lesson" ? lesson?.parts[Number(number)]?.text : lesson?.sounds[Number(number)]?.word;
  }
  return text ? { text, voice: MENTOR.voice } : null;
}
