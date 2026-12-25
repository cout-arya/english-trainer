"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { accountsReady } from "@/lib/accounts/settings";
import { getUser } from "@/lib/accounts/user";
import { learnerDay } from "@/lib/progress";
import { ServiceError } from "@/lib/service-error";
import { finishTalk, forgetMemories, startTalk } from "@/lib/talk/store";

async function signedIn() {
  const user = await getUser();
  if (!user) redirect(accountsReady() ? "/sign-in" : "/talk");
  return user;
}

const text = (form: FormData, name: string) => String(form.get(name) ?? "");

export async function beginTalk(form: FormData) {
  const user = await signedIn();
  const id = await startTalk(user.id, {
    topicId: text(form, "topic"),
    partnerId: text(form, "partner"),
    day: learnerDay(text(form, "day") || null),
  });
  redirect(`/talk/${id}`);
}

/** Ends a talk and shows its report. Returns a message if the review failed. */
export async function endTalk(id: string): Promise<string | null> {
  const user = await signedIn();
  let problem: string | null = null;
  try {
    await finishTalk(user.id, String(id));
  } catch (error) {
    if (!(error instanceof ServiceError)) throw error;
    problem = error.message;
  }
  refresh();
  return problem;
}

export async function forgetEverything() {
  const user = await signedIn();
  await forgetMemories(user.id);
  refresh();
}
