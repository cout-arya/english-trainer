import "server-only";
import { z } from "zod";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { DRILLS, findDrill } from "@/lib/drills";
import { addDays, mergeProgress, recordResult, toDay, type Day, type Progress } from "@/lib/review";
import { overallResult, type SoundResult } from "@/lib/speech/classify";

/** Reads one learner's progress. */
export async function readProgress(
  userId: string,
  tx: Prisma.TransactionClient = db(),
): Promise<Progress> {
  const drills = await tx.drillProgress.findMany({ where: { userId } });
  const days = await tx.practiceDay.findMany({ where: { userId } });
  return {
    drills: Object.fromEntries(
      drills.map(({ drillId, lastDay, countedDay, dueOn, streak }) => [
        drillId,
        { lastDay, countedDay, dueOn, streak },
      ]),
    ),
    days: Object.fromEntries(days.map(({ day, clear, swapped }) => [day, { clear, swapped }])),
  };
}

/** Changes one learner's progress. Two devices saving at once take turns. */
async function changeProgress(
  userId: string,
  change: (progress: Progress) => Progress,
): Promise<Progress> {
  return db().$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "user" WHERE "id" = ${userId} FOR UPDATE`;
    const before = await readProgress(userId, tx);
    const after = change(before);
    for (const [drillId, data] of Object.entries(after.drills)) {
      if (data === before.drills[drillId]) continue;
      await tx.drillProgress.upsert({
        where: { userId_drillId: { userId, drillId } },
        create: { userId, drillId, ...data },
        update: data,
      });
    }
    for (const [day, data] of Object.entries(after.days)) {
      if (data === before.days[day]) continue;
      await tx.practiceDay.upsert({
        where: { userId_day: { userId, day } },
        create: { userId, day, ...data },
        update: data,
      });
    }
    return after;
  });
}

const isDay = (value: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(value) && addDays(value, 0) === value;

/**
 * The learner's own calendar day, sent by the browser. No time zone is more
 * than a day from the server's, so anything further is a wrong clock.
 */
export function learnerDay(sent: string | null, now = new Date()): Day {
  const today = toDay(now);
  const near = [addDays(today, -1), today, addDays(today, 1)];
  return sent && near.includes(sent) ? sent : today;
}

export const saveResult = (userId: string, drillId: string, sounds: SoundResult[], day: Day) =>
  changeProgress(userId, (progress) =>
    recordResult(progress, drillId, overallResult(sounds), sounds, day),
  );

const day = z.string().refine(isDay);
const count = z.number().int().min(0).max(10_000);

/** The shape of progress sent by a browser, which could contain anything. */
const sentProgress = z.object({
  drills: z
    .record(
      z.string(),
      z.object({
        lastDay: day,
        countedDay: day.nullable(),
        dueOn: day.nullable(),
        streak: z.number().int().min(0).max(2),
      }),
    )
    .refine((drills) => Object.keys(drills).length <= DRILLS.length * 2),
  days: z
    .record(day, z.object({ clear: count, swapped: count }))
    .refine((days) => Object.keys(days).length <= 1000),
});

/** Copies progress made before signing in. Safe to repeat. */
export async function importProgress(userId: string, sent: unknown): Promise<Progress> {
  const { drills, days } = sentProgress.parse(sent);
  const known = Object.fromEntries(Object.entries(drills).filter(([id]) => findDrill(id)));
  return changeProgress(userId, (saved) => mergeProgress(saved, { drills: known, days }));
}
