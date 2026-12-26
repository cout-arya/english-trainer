"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import type { FormState } from "@/app/profile-actions";
import { accountsReady } from "@/lib/accounts/settings";
import { getUser } from "@/lib/accounts/user";
import { startInterview, startRounds } from "@/lib/interview/store";
import { MAX_STORIES, removeStory, saveStory, storyInput } from "@/lib/interview/stories";
import { learnerDay } from "@/lib/progress";

async function signedIn() {
  const user = await getUser();
  if (!user) redirect(accountsReady() ? "/sign-in" : "/interview");
  return user;
}

const text = (form: FormData, name: string) => String(form.get(name) ?? "");
const day = (form: FormData) => learnerDay(text(form, "day") || null);

export async function beginInterview(form: FormData) {
  const user = await signedIn();
  const id = await startInterview(user.id, {
    typeId: text(form, "type"),
    interviewerId: text(form, "interviewer"),
    lengthId: text(form, "length"),
    day: day(form),
  });
  redirect(`/interview/${id}`);
}

/** Starts three timed rounds of a question or a story. */
export async function beginRounds(form: FormData) {
  const user = await signedIn();
  const id = await startRounds(user.id, { questionId: text(form, "question"), storyId: text(form, "story"), day: day(form) });
  redirect(id ? `/rounds/${id}` : "/rounds");
}

export async function submitStory(_: FormState, form: FormData): Promise<FormState> {
  const user = await signedIn();
  const values = Object.fromEntries(["theme", "title", "situation", "action", "result"].map((name) => [name, text(form, name)]));
  const story = storyInput.safeParse(values);
  if (!story.success) {
    return {
      fields: Object.fromEntries(story.error.issues.toReversed().map((issue) => [String(issue.path[0]), issue.message])),
      values,
    };
  }
  const id = text(form, "id");
  if (!(await saveStory(user.id, story.data, id || undefined))) {
    return {
      error: id ? "This story was deleted. Copy your text and add a new one." : `You have ${MAX_STORIES} stories. Delete one to add another.`,
      values,
    };
  }
  redirect("/stories");
}

export async function deleteStory(id: string) {
  const user = await signedIn();
  await removeStory(user.id, String(id));
  refresh();
}
