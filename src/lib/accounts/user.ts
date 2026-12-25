import "server-only";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { getAuth } from "./auth";
import { accountsReady, isAllowed } from "./settings";

export type User = { id: string; name: string; email: string };

/** The signed-in person, checked against the database, or `null`. */
export const getUser = cache(async (): Promise<User | null> => {
  // Read first, so that this always runs per request and never at build time.
  const requestHeaders = await headers();
  if (!accountsReady()) return null;
  const session = await getAuth().api.getSession({ headers: requestHeaders });
  if (!session || !isAllowed(session.user.email)) return null;
  const { id, name, email } = session.user;
  return { id, name, email };
});

/**
 * For practice pages. Returns `null` only while accounts are switched off, when
 * the app runs without sign-in on the owner's computer.
 */
export async function requireUser(): Promise<User | null> {
  const user = await getUser();
  if (!user && accountsReady()) redirect("/sign-in");
  return user;
}
