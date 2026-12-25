import { randomUUID } from "node:crypto";
import type { BrowserContext } from "@playwright/test";
import { makeSignature } from "better-auth/crypto";

export const APP = "http://localhost:3101";
export async function query(sql: string, values: unknown[] = []): Promise<unknown[]> {
  const response = await fetch("http://127.0.0.1:3198", { method: "POST", body: JSON.stringify({ sql, values }) });
  if (!response.ok) throw new Error(await response.text());
  return response.json();
}

/** Puts a signed-in learner straight into the test database. */
export async function makeLearner(name: string) {
  await query('DELETE FROM "user" WHERE "id" = $1', [name]);
  await query('INSERT INTO "user" ("id","name","email","emailVerified") VALUES ($1,$2,$3,true)', [name, `Learner ${name}`, `${name}@example.com`]);
}
export async function signIn(context: BrowserContext, name: string) {
  const token = randomUUID();
  await query('INSERT INTO "session" ("id","token","userId","expiresAt","updatedAt") VALUES ($1,$2,$3, now() + interval \'1 day\', now())', [randomUUID(), token, name]);
  const signature = await makeSignature(token, "a-secret-used-only-by-these-tests-0123456789");
  await context.addCookies([{ name: "better-auth.session_token", value: encodeURIComponent(`${token}.${signature}`), url: APP }]);
}
