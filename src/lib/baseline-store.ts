import "server-only";
import { z } from "zod";
import { coversQuestion } from "@/lib/ai/check-answer";
import { BASELINE_STEPS, findStep, heardSounds, type BaselineResult, type BaselineStep } from "@/lib/baseline";
import { db } from "@/lib/db";
import { addDays, type Day } from "@/lib/review";
import { ServiceError } from "@/lib/service-error";
import { assess } from "@/lib/speech/azure";
import { classify, readDrillScores, type SoundResult } from "@/lib/speech/classify";
import { transcribe } from "@/lib/speech/deepgram";
import { DEFAULT_FILLERS, measureSpeech } from "@/lib/speech/metrics";

const soundsShape = z.record(z.string(), z.array(z.enum(["clear", "swapped", "unsure"])));

/** An unfinished test and the steps already done, or `null`. */
export async function openBaseline(userId: string): Promise<{ id: string; done: string[] } | null> {
  const open = await db().baseline.findFirst({
    where: { userId, finishedAt: null },
    orderBy: { startedAt: "desc" },
    include: { attempts: { select: { step: true } } },
  });
  if (!open) return null;
  return {
    id: open.id,
    done: [...Object.keys(soundsShape.parse(open.sounds)), ...open.attempts.map((a) => a.step!)],
  };
}

/** Every finished test, oldest first. The first is the learner's baseline. */
export async function readBaselines(userId: string): Promise<BaselineResult[]> {
  const rows = await db().baseline.findMany({
    where: { userId, finishedAt: { not: null } },
    orderBy: { finishedAt: "asc" },
    include: { attempts: { orderBy: { step: "asc" } } },
  });
  return rows.map((row) => ({
    finishedAt: row.finishedAt!.toISOString(),
    sounds: heardSounds(soundsShape.parse(row.sounds)),
    activeDays: row.activeDays ?? 0,
    attempts: row.attempts.map(
      ({ step, prompt, transcript, speechMs, words, longPauses, fillers, repeats, covered }) => ({
        step: step!, prompt, transcript, speechMs, words, longPauses, fillers, repeats, covered,
      }),
    ),
  }));
}

/** Starts a new test, dropping one that was left unfinished. */
export async function startBaseline(userId: string) {
  await db().$transaction([
    db().baseline.deleteMany({ where: { userId, finishedAt: null } }),
    db().baseline.create({ data: { userId } }),
  ]);
}

export class NothingHeard extends Error {}

const nothingHeard = () =>
  new NothingHeard("Your voice was not clear enough to use. Move closer to the microphone and record again.");

type Scored =
  | { sounds: SoundResult[] }
  | { attempt: { prompt: string; transcript: string; covered: boolean | null } & ReturnType<typeof measureSpeech> };

async function score(step: BaselineStep, wav: ArrayBuffer, fillers: string[]): Promise<Scored> {
  if (step.kind === "sounds") {
    const scores = readDrillScores(await assess(wav, step.drill.text), step.drill);
    const sounds = scores.flat().map((s) => classify(s));
    if (sounds.every((s) => s === "unsure")) throw nothingHeard();
    return { sounds };
  }
  const { transcript, words } = await transcribe(wav);
  const numbers = measureSpeech(words, fillers);
  if (numbers.words < 5) throw nothingHeard();
  const prompt = step.kind === "answer" ? step.question : step.text;
  const covered = step.kind === "answer" ? await coversQuestion(step.question, transcript) : null;
  return { attempt: { prompt, transcript, covered, ...numbers } };
}

/** Scores one step and saves it. The last step finishes the test. */
export async function saveStep(
  userId: string,
  stepId: string,
  wav: ArrayBuffer,
  today: Day,
): Promise<{ done: string[]; finished: boolean; attemptId: string | null }> {
  const step = findStep(stepId);
  const open = await openBaseline(userId);
  if (!step || !open) throw new ServiceError("unavailable", "This test is not open. Reload the page.");
  if (open.done.includes(stepId)) return { done: open.done, finished: false, attemptId: null };

  const profile = await db().profile.findUnique({ where: { userId }, select: { fillerWords: true } });
  const scored = await score(step, wav, profile?.fillerWords ?? DEFAULT_FILLERS);

  return db().$transaction(async (tx) => {
    // Locks the test, so that two tabs cannot overwrite each other's steps.
    await tx.$queryRaw`SELECT "id" FROM "baseline" WHERE "id" = ${open.id} FOR UPDATE`;
    const row = await tx.baseline.findUniqueOrThrow({
      where: { id: open.id },
      include: { attempts: { select: { step: true } } },
    });
    const sounds = soundsShape.parse(row.sounds);
    const done = new Set([...Object.keys(sounds), ...row.attempts.map((a) => a.step!)]);
    let attemptId: string | null = null;
    if (!done.has(stepId)) {
      if ("sounds" in scored) sounds[stepId] = scored.sounds;
      else {
        const saved = await tx.attempt.create({
          data: { ...scored.attempt, userId, baselineId: open.id, step: stepId },
        });
        attemptId = saved.id;
      }
      done.add(stepId);
    }
    const finished = BASELINE_STEPS.every((s) => done.has(s.id));
    await tx.baseline.update({
      where: { id: open.id },
      data: {
        sounds,
        ...(finished && {
          finishedAt: new Date(),
          activeDays: await tx.practiceDay.count({
            where: { userId, day: { gt: addDays(today, -7), lte: today } },
          }),
        }),
      },
    });
    return { done: [...done], finished, attemptId };
  });
}
