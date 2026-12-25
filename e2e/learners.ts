import { randomUUID } from "node:crypto";
import type { BrowserContext } from "@playwright/test";
import { makeSignature } from "better-auth/crypto";
import { Client } from "pg";

export const APP = "http://localhost:3101";
export async function query(sql: string, values: unknown[] = []) {
  const client = new Client({ connectionString: "postgresql://postgres@127.0.0.1:54329/postgres?sslmode=disable" });
  await client.connect();
  try {
    return (await client.query(sql, values)).rows;
  } finally {
    await client.end();
  }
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
