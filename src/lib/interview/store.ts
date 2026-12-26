import "server-only";
import { compareAnswers, reviewInterview } from "@/lib/ai/review-answers";
import { db } from "@/lib/db";
import { readProfile, readQuestions } from "@/lib/profile";
import type { QuestionType } from "@/lib/questions";
import type { Day } from "@/lib/review";
import { transcribe } from "@/lib/speech/deepgram";
import { DEFAULT_FILLERS, measureSpeech, type SpeechNumbers } from "@/lib/speech/metrics";
import { NothingHeard } from "@/lib/speech/nothing-heard";
import { readTalk } from "@/lib/talk/store";
import {
  findInterviewer, findLength, findType, INTERVIEWERS, isQuestionType, mainAnswer, planQuestions,
  type AnswerReview, type Comparison, type Planned,
} from "./plan";
import { ROUNDS } from "./rounds";
import { readFacts, readStory, show, type Story } from "./stories";
import { findTheme } from "./themes";

/** Interviews whose questions are not asked again soon. */
const REMEMBERED = 6;

/** Plans the questions and starts an interview. The first line is ready at once. */
export async function startInterview(
  userId: string,
  { typeId, interviewerId, lengthId, day }: { typeId: string; interviewerId: string; lengthId: string; day: Day },
): Promise<string> {
  const type = findType(typeId);
  const interviewer = findInterviewer(interviewerId) ?? INTERVIEWERS[0];
  const [bank, earlier] = await Promise.all([
    readQuestions(userId),
    db().conversation.findMany({
      where: { userId, kind: "interview" },
      orderBy: { startedAt: "desc" },
      take: REMEMBERED,
      select: { plan: true },
    }),
  ]);
  const recent = earlier.flatMap((row) => (row.plan as Planned[] | null) ?? []).map((q) => q.text);
  const plan = planQuestions(type.id, findLength(lengthId).questions, bank, recent);
  const { id } = await db().conversation.create({
    data: {
      userId,
      kind: "interview",
      topic: type.id,
      partner: interviewer.id,
      day,
      plan,
      turns: { create: { position: 0, speaker: "partner", question: 0, text: `${interviewer.hello} ${plan[0].text}` } },
    },
  });
  return id;
}

/** Too little to give feedback on. */
const MIN_WORDS = 5;

/** Writes down one recorded answer and counts its numbers. */
async function hear(userId: string, speech: ArrayBuffer): Promise<SpeechNumbers & { transcript: string }> {
  const [{ transcript, words }, profile] = await Promise.all([transcribe(speech), readProfile(userId)]);
  const numbers = measureSpeech(words, profile?.fillerWords ?? DEFAULT_FILLERS);
  if (numbers.words < MIN_WORDS) {
    throw new NothingHeard("Your voice was not clear enough to use. Move closer to the microphone and try again.");
  }
  return { transcript, ...numbers };
}

export type Retry = SpeechNumbers & { id: string; question: number; transcript: string; review: Comparison };

const numbers = { speechMs: true, words: true, longPauses: true, fillers: true, repeats: true } as const;

/** Every new try at the questions of one interview, oldest first. */
export async function readRetries(userId: string, id: string): Promise<Retry[]> {
  const rows = await db().attempt.findMany({
    where: { userId, conversationId: id },
    orderBy: { createdAt: "asc" },
    select: { id: true, question: true, transcript: true, review: true, ...numbers },
  });
  return rows.map((row) => ({ ...row, question: row.question!, review: row.review as Comparison }));
}

/** Saves a new try at one question of a finished interview, compared with the first. */
export async function retryQuestion(
  userId: string,
  id: string,
  question: number,
  speech: ArrayBuffer,
  day: Day,
): Promise<{ attemptId: string } | null> {
  const talk = await readTalk(userId, id);
  const planned = talk?.plan?.[question];
  const first = talk && mainAnswer(talk.turns, question);
  if (!talk?.ended || !planned || !first) return null;
  const { transcript, ...counted } = await hear(userId, speech);
  const feedback = talk.report?.interview;
  const advice = [
    feedback?.answers[question]?.note,
    ...(feedback?.fixes ?? []).filter((f) => f.question === question).map((f) => `${f.title}. ${f.instead}`),
  ].filter(Boolean).join("\n");
  const { covered, ...review } = await compareAnswers({ question: planned.text, first: first.text, second: transcript, advice });
  const { id: attemptId } = await db().attempt.create({
    data: { userId, conversationId: id, question, day, prompt: planned.text, transcript, ...counted, covered, review },
  });
  return { attemptId };
}

/** Starts three timed rounds of one question from the bank, or of a story. */
export async function startRounds(
  userId: string,
  { questionId, storyId, day }: { questionId: string; storyId: string; day: Day },
): Promise<string | null> {
  const story = storyId ? await readStory(userId, storyId) : null;
  const theme = story && findTheme(story.theme);
  const question = theme
    ? { type: "behavioural", text: theme.question }
    : (await readQuestions(userId)).find((q) => q.id === questionId);
  if (!question) return null;
  const { id } = await db().roundSet.create({
    data: { userId, type: question.type, question: question.text, storyId: story?.id, day },
  });
  return id;
}

export type Round = SpeechNumbers & { id: string; step: string; transcript: string };
export type RoundSet = {
  id: string;
  type: QuestionType;
  question: string;
  day: Day;
  story: Story | null;
  rounds: Round[];
  review: AnswerReview | null;
};

export async function readRounds(userId: string, id: string): Promise<RoundSet | null> {
  const row = await db().roundSet.findFirst({
    where: { id, userId },
    include: {
      story: true,
      attempts: { orderBy: { step: "asc" }, select: { id: true, step: true, transcript: true, ...numbers } },
    },
  });
  if (!row) return null;
  const { type, question, day, story } = row;
  return {
    id, question, day,
    story: story && show(story),
    type: isQuestionType(type) ? type : "hr",
    rounds: row.attempts.map((a) => ({ ...a, step: a.step! })),
    review: row.review as AnswerReview | null,
  };
}

/** Saves the next round. Sending the same round twice keeps the first. */
export async function saveRound(
  userId: string,
  id: string,
  step: string,
  speech: ArrayBuffer,
): Promise<{ attemptId: string } | null> {
  const set = await readRounds(userId, id);
  if (!set) return null;
  const done = set.rounds.find((r) => r.step === step);
  if (done) return { attemptId: done.id };
  if (ROUNDS[set.rounds.length]?.step !== step) return null;
  const heard = await hear(userId, speech);
  const saved = await db().attempt.upsert({
    where: { roundsId_step: { roundsId: id, step } },
    create: { userId, roundsId: id, step, prompt: set.question, ...heard },
    update: {},
  });
  return { attemptId: saved.id };
}

/** Gives feedback on the last round, once. */
export async function reviewRounds(userId: string, id: string): Promise<boolean> {
  const set = await readRounds(userId, id);
  if (!set || set.rounds.length < ROUNDS.length) return false;
  if (set.review) return true;
  // The longest round holds the most facts, and the last one is the one to improve.
  const { answers } = await reviewInterview(
    {
      plan: [{ type: set.type, text: set.question }],
      lines: [
        { speaker: "learner", question: 0, text: set.rounds[0].transcript },
        { speaker: "partner", question: 0, text: "Please say the same again in 60 seconds." },
        { speaker: "learner", question: 0, text: set.rounds.at(-1)!.transcript },
      ],
    },
    await readFacts(userId),
    { fixes: false },
  );
  const review = answers[0];
  if (!review) return false;
  await db().roundSet.updateMany({ where: { id, userId }, data: { review } });
  return true;
}

/** Finished and unfinished sets, newest first. */
export async function pastRounds(userId: string, take: number): Promise<{ id: string; question: string; day: Day; done: number }[]> {
  const rows = await db().roundSet.findMany({
    where: { userId, attempts: { some: {} } },
    orderBy: [{ createdAt: "desc" }, { id: "asc" }],
    take,
    select: { id: true, question: true, day: true, _count: { select: { attempts: true } } },
  });
  return rows.map(({ _count, ...row }) => ({ ...row, done: _count.attempts }));
}
