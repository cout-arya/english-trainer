import "server-only";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { cache } from "react";
import { getAuth } from "./auth";
import { accountsReady, isAllowed } from "./settings";

export type User = { id: string; name: string; email: string };

/** The signed-in person, checked against the database, or `null`. */
export const getUser = cache(async (): Promise<User | null> => {
  // Waits for a real visit. Without it, every link on the screen would run its
  // whole page in advance, with its database queries.
  await connection();
  if (!accountsReady()) return null;
  const session = await getAuth().api.getSession({ headers: await headers() });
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
