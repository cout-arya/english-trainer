"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getAuth } from "@/lib/accounts/auth";
import { accountsReady } from "@/lib/accounts/settings";
import { getUser } from "@/lib/accounts/user";
import { db } from "@/lib/db";
import { importProgress } from "@/lib/progress";
import type { Progress } from "@/lib/review";

export async function signInWithGoogle() {
  if (!accountsReady()) redirect("/sign-in");
  const { url } = await getAuth().api.signInSocial({
    body: { provider: "google", callbackURL: "/sounds", errorCallbackURL: "/sign-in" },
    headers: await headers(),
  });
  redirect(url ?? "/sign-in?error=no_address");
}

export async function signOut() {
  if (accountsReady()) await getAuth().api.signOut({ headers: await headers() });
  redirect("/");
}

/** Deletes the learner, their sign-ins and all their progress. */
export async function deleteAccount() {
  const user = await getUser();
  if (!user) redirect("/sign-in");
  await db().user.delete({ where: { id: user.id } });
  await getAuth().api.signOut({ headers: await headers() }).catch(() => {});
  redirect("/");
}

/** Copies progress made in this browser into the account. `null` if it failed. */
export async function addBrowserProgress(progress: unknown): Promise<Progress | null> {
  const user = await getUser();
  if (!user) return null;
  try {
    return await importProgress(user.id, progress);
  } catch (error) {
    console.error("Copying browser progress failed:", error);
    return null;
  }
}
