import "server-only";
import { randomUUID } from "node:crypto";
import { continueTalk, openWithMemory, reviewTalk } from "@/lib/ai/talk";
import { db } from "@/lib/db";
import type { Day } from "@/lib/review";
import { transcribe } from "@/lib/speech/deepgram";
import { DEFAULT_FILLERS, measureSpeech } from "@/lib/speech/metrics";
import { NothingHeard } from "@/lib/speech/nothing-heard";
import { speak } from "@/lib/speech/voice";
import { findPartner, findTopic, MAX_ANSWERS, TOPICS, type Partner, type TalkTurn, type Topic } from "./topics";

export const VOICE_RATE = "-8%";
const MEMORIES_KEPT = 12;
/** Too little to review. A correction here would only discourage. */
const MIN_WORDS_TO_REVIEW = 12;

const turnFields = { id: true, speaker: true, text: true, starters: true, speechMs: true, words: true } as const;

export type Talk = {
  id: string;
  topic: Topic;
  partner: Partner;
  ended: boolean;
  praise: string | null;
  turns: TalkTurn[];
  corrections: { id: string; said: string; better: string; reason: string }[];
};

export async function readTalk(userId: string, id: string): Promise<Talk | null> {
  const row = await db().conversation.findFirst({
    where: { id, userId },
    include: {
      turns: { orderBy: { position: "asc" }, select: turnFields },
      corrections: { orderBy: { createdAt: "asc" }, select: { id: true, said: true, better: true, reason: true } },
    },
  });
  if (!row) return null;
  return {
    id: row.id,
    topic: findTopic(row.topic) ?? TOPICS[0],
    partner: findPartner(row.partner),
    ended: Boolean(row.endedAt),
    praise: row.praise,
    turns: row.turns as TalkTurn[],
    corrections: row.corrections,
  };
}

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

/** The partner's voice as text that fits in JSON, or `null` if it is not ready. */
const voiceFor = (text: string, partner: Partner): Promise<string | null> =>
  speak(text, { voice: partner.voice, rate: VOICE_RATE })
    .then((stream) => new Response(stream).arrayBuffer())
    .then((audio) => Buffer.from(audio).toString("base64"))
    .catch(() => null);

/**
 * Writes down what the learner said and gets the partner's reply. The slow steps
 * overlap where they can, because a long wait would break the talk.
 */
export async function answerInTalk(
  userId: string,
  id: string,
  speech: ArrayBuffer,
): Promise<{ turns: TalkTurn[]; last: boolean; voice: string | null } | null> {
  const heard = transcribe(speech);
  // Handled below. This stops a warning if the talk turns out to be over.
  heard.catch(() => {});
  const [talk, profile] = await Promise.all([
    readTalk(userId, id),
    db().profile.findUnique({ where: { userId }, select: { fillerWords: true } }),
  ]);
  if (!talk || talk.ended) return null;
  const { transcript, words } = await heard;
  if (!transcript.trim()) throw new NothingHeard("I didn't hear any words. Take your time and try again.");
  const { speechMs, words: count, longPauses, fillers } = measureSpeech(words, profile?.fillerWords ?? DEFAULT_FILLERS);

  const answers = talk.turns.filter((t) => t.speaker === "learner").length + 1;
  const last = answers >= MAX_ANSWERS;
  const reply = await continueTalk({
    partner: talk.partner,
    topic: talk.topic,
    lines: [...talk.turns, { speaker: "learner", text: transcript }],
    last,
  });

  const position = talk.turns.length;
  const said: TalkTurn = { id: randomUUID(), speaker: "learner", text: transcript, starters: [], speechMs, words: count };
  const next: TalkTurn = {
    id: randomUUID(), speaker: "partner", text: reply.text, starters: last ? [] : reply.starters, speechMs: 0, words: 0,
  };
  const [voice] = await Promise.all([
    voiceFor(reply.text, talk.partner),
    // One statement, so both lines are saved or neither is.
    db().turn.createMany({
      data: [
        { ...said, conversationId: id, position, longPauses, fillers },
        { ...next, conversationId: id, position: position + 1 },
      ],
    }),
  ]);
  return { turns: [said, next], last, voice };
}

/**
 * Ends a talk and reviews it. The talk still ends if the review fails, and the
 * learner can ask for the review again.
 */
export async function finishTalk(userId: string, id: string): Promise<void> {
  const talk = await readTalk(userId, id);
  if (!talk || talk.praise) return;
  await db().conversation.updateMany({ where: { id, userId, endedAt: null }, data: { endedAt: new Date() } });

  const spoken = talk.turns.filter((t) => t.speaker === "learner");
  if (spoken.reduce((sum, t) => sum + t.words, 0) < MIN_WORDS_TO_REVIEW) return;

  const { praise, corrections, remember } = await reviewTalk(talk.partner, talk.turns);
  await db().$transaction(async (tx) => {
    // Only the first review counts, even if the button is pressed twice.
    const first = await tx.conversation.updateMany({ where: { id, userId, praise: null }, data: { praise } });
    if (!first.count) return;
    await tx.correction.createMany({ data: corrections.map((c) => ({ ...c, userId, conversationId: id })) });
    await tx.memory.createMany({ data: remember.map((text) => ({ text, userId })) });
    const old = await tx.memory.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      skip: MEMORIES_KEPT,
      select: { id: true },
    });
    await tx.memory.deleteMany({ where: { id: { in: old.map((m) => m.id) } } });
  });
}

export const enoughToReview = (turns: TalkTurn[]) =>
  turns.reduce((sum, t) => sum + (t.speaker === "learner" ? t.words : 0), 0) >= MIN_WORDS_TO_REVIEW;

export const readMemories = async (userId: string): Promise<string[]> =>
  (await db().memory.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, take: 6 })).map((m) => m.text);

export const forgetMemories = (userId: string) => db().memory.deleteMany({ where: { userId } });

export type PastTalk = { id: string; topic: string; day: Day; ended: boolean; speechMs: number };

/** Recent talks in which the learner said something, newest first. */
export async function recentTalks(userId: string, take = 8): Promise<PastTalk[]> {
  const rows = await db().conversation.findMany({
    where: { userId, turns: { some: { speaker: "learner" } } },
    orderBy: { startedAt: "desc" },
    take,
    include: { turns: { where: { speaker: "learner" }, select: { speechMs: true } } },
  });
  return rows.map((row) => ({
    id: row.id,
    topic: (findTopic(row.topic) ?? TOPICS[0]).name,
    day: row.day,
    ended: Boolean(row.endedAt),
    speechMs: row.turns.reduce((sum, t) => sum + t.speechMs, 0),
  }));
}

/** Text and voice for something the partner says, only for its own learner. */
export async function spokenText(userId: string, kind: string, id: string) {
  if (kind === "turn") {
    const turn = await db().turn.findFirst({
      where: { id, speaker: "partner", conversation: { userId } },
      include: { conversation: { select: { partner: true } } },
    });
    return turn && { text: turn.text, voice: findPartner(turn.conversation.partner).voice };
  }
  const correction = await db().correction.findFirst({ where: { id, userId } });
  return correction && { text: correction.better, voice: findPartner("").voice };
}
