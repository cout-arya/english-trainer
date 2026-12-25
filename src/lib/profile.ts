import "server-only";
import { cache } from "react";
import { z } from "zod";
import { writeQuestions } from "@/lib/ai/write-questions";
import { removeContacts } from "@/lib/contacts";
import { db } from "@/lib/db";
import { QUESTION_TYPES, STARTER_QUESTIONS, type Question } from "@/lib/questions";
import { addDays, toDay } from "@/lib/review";
import { DEFAULT_FILLERS } from "@/lib/speech/metrics";

export const readProfile = cache((userId: string) =>
  db().profile.findUnique({ where: { userId } }),
);

export const goalInput = z.object({
  targetRole: z.string().trim().min(2, "Enter the job you want.").max(80, "Use 80 characters or fewer."),
  interviewDate: z
    .string()
    .refine((day) => !day || (/^\d{4}-\d{2}-\d{2}$/.test(day) && addDays(day, 0) === day), "Choose a valid date.")
    .refine((day) => !day || day >= addDays(toDay(new Date()), -1), "Choose a date that has not passed."),
  dailyMinutes: z.coerce.number().refine((n) => [10, 20, 30].includes(n), "Choose 10, 20 or 30 minutes."),
});

export async function saveGoal(userId: string, goal: z.infer<typeof goalInput>) {
  const data = { ...goal, interviewDate: goal.interviewDate || null };
  await db().profile.upsert({
    where: { userId },
    create: { userId, ...data, fillerWords: DEFAULT_FILLERS },
    update: data,
  });
}

export const LIMITS = { resume: 15_000, job: 10_000 };

export const detailsInput = z.object({
  resumeText: z.string().max(LIMITS.resume, "This resume is too long. Keep it under 15,000 characters."),
  jobDescription: z.string().max(LIMITS.job, "This job description is too long. Keep it under 10,000 characters."),
  fillerWords: z.string().transform((text) =>
    [...new Set(text.split(",").map((w) => w.trim().toLowerCase()).filter(Boolean))],
  ).refine((words) => words.length <= 10 && words.every((w) => w.length <= 30), "Use up to 10 short words."),
});

/** Saves the texts without contact details, and says what was taken out. */
export async function saveDetails(
  user: { id: string; name: string },
  details: z.infer<typeof detailsInput>,
) {
  const { text, removed } = removeContacts(details.resumeText, user.name);
  const jobDescription = details.jobDescription.trim();
  await db().profile.update({
    where: { userId: user.id },
    data: { ...details, resumeText: text, jobDescription },
  });
  return { resumeText: text, jobDescription, removed };
}

/** The learner's own questions first, newest first, then the starter ones. */
export async function readQuestions(userId: string): Promise<Question[]> {
  const rows = await db().question.findMany({
    where: { userId },
    orderBy: [{ createdAt: "desc" }, { id: "asc" }],
  });
  const own = rows.map(({ id, type, text, source }) => ({ id, type, text, source }) as Question);
  return [...own, ...STARTER_QUESTIONS];
}

/** Replaces earlier written questions. Questions the learner added are kept. */
export async function createQuestions(userId: string): Promise<number> {
  const profile = await db().profile.findUniqueOrThrow({ where: { userId } });
  const own = await db().question.findMany({ where: { userId, source: "own" } });
  const written = await writeQuestions({
    targetRole: profile.targetRole,
    resume: profile.resumeText,
    job: profile.jobDescription,
    existing: [...own, ...STARTER_QUESTIONS].map((q) => q.text),
  });
  await db().$transaction([
    db().question.deleteMany({ where: { userId, source: { not: "own" } } }),
    db().question.createMany({ data: written.map((q) => ({ ...q, userId })) }),
  ]);
  return written.length;
}

export const questionInput = z.object({
  type: z.enum(QUESTION_TYPES),
  text: z.string().trim().min(8, "Write the full question.").max(300, "Use 300 characters or fewer."),
});

export const MAX_OWN = 100;

export async function addQuestion(userId: string, question: z.infer<typeof questionInput>): Promise<boolean> {
  if ((await db().question.count({ where: { userId, source: "own" } })) >= MAX_OWN) return false;
  await db().question.create({ data: { ...question, userId, source: "own" } });
  return true;
}

export const removeQuestion = (userId: string, id: string) =>
  db().question.deleteMany({ where: { id, userId } });
