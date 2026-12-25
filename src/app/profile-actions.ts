"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import type { z } from "zod";
import { accountsReady } from "@/lib/accounts/settings";
import { getUser, type User } from "@/lib/accounts/user";
import { startBaseline } from "@/lib/baseline-store";
import {
  addQuestion,
  createQuestions,
  detailsInput,
  goalInput,
  questionInput,
  readProfile,
  removeQuestion,
  saveDetails,
  saveGoal,
} from "@/lib/profile";
import { ServiceError } from "@/lib/service-error";

/** What a form shows after it is sent. */
export type FormState = {
  error?: string;
  /** Messages beside the fields they belong to. */
  fields?: Record<string, string>;
  message?: string;
  /** What was typed, so a mistake never clears the form. */
  values?: Record<string, string>;
};

async function signedIn(): Promise<User> {
  const user = await getUser();
  if (!user) redirect(accountsReady() ? "/sign-in" : "/sounds");
  return user;
}

const textValues = (form: FormData) =>
  Object.fromEntries([...form].filter((entry): entry is [string, string] => typeof entry[1] === "string"));

const fieldErrors = (error: z.ZodError) =>
  Object.fromEntries(error.issues.toReversed().map((issue) => [String(issue.path[0]), issue.message]));

export async function submitGoal(_: FormState, form: FormData): Promise<FormState> {
  const user = await signedIn();
  const values = textValues(form);
  const goal = goalInput.safeParse(values);
  if (!goal.success) return { fields: fieldErrors(goal.error), values };
  await saveGoal(user.id, goal.data);
  redirect("/profile");
}

export async function submitDetails(_: FormState, form: FormData): Promise<FormState> {
  const user = await signedIn();
  if (!(await readProfile(user.id))) redirect("/welcome");
  const values = textValues(form);
  const details = detailsInput.safeParse(values);
  if (!details.success) return { fields: fieldErrors(details.error), values };

  const { resumeText, jobDescription, removed } = await saveDetails(user, details.data);
  const saved: FormState = {
    values: { resumeText, jobDescription, fillerWords: details.data.fillerWords.join(", ") },
    message: removed.length
      ? `Saved. Removed from your resume: ${new Intl.ListFormat("en").format(removed)}. Check that nothing else private is left.`
      : "Saved.",
  };
  if (values.then !== "questions") return saved;

  if (resumeText.length < 200) {
    return { ...saved, fields: { resumeText: "Add more about your projects, skills and work before creating questions." } };
  }
  try {
    await createQuestions(user.id);
  } catch (error) {
    if (error instanceof ServiceError) return { ...saved, error: error.message };
    throw error;
  }
  redirect("/questions?new=1");
}

export async function submitQuestion(_: FormState, form: FormData): Promise<FormState> {
  const user = await signedIn();
  const values = textValues(form);
  const question = questionInput.safeParse(values);
  if (!question.success) return { fields: fieldErrors(question.error), values };
  if (!(await addQuestion(user.id, question.data))) {
    return { error: "You have 100 questions of your own. Delete one to add another.", values };
  }
  refresh();
  return { message: "Added to your questions." };
}

export async function deleteQuestion(id: string) {
  const user = await signedIn();
  await removeQuestion(user.id, String(id));
  refresh();
}

export async function beginBaseline() {
  const user = await signedIn();
  await startBaseline(user.id);
  redirect("/baseline");
}
