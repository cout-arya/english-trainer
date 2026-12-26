import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { DRILLS } from "@/lib/drills";
import { addDays, toDay } from "@/lib/review";
import type { AzureResult } from "@/lib/speech/classify";
import { encodeWav } from "@/lib/speech/wav";
import { startDatabase } from "./database.mjs";

const incoming = vi.hoisted(() => ({ headers: new Headers(), azure: {} as unknown }));
vi.mock("next/headers", () => ({
  headers: async () => incoming.headers,
  cookies: async () => ({ set: () => {}, get: () => undefined }),
}));
vi.mock("next/server", async (original) => ({ ...(await original<object>()), connection: async () => {} }));
vi.mock("@/lib/speech/azure", async (original) => ({
  ...(await original<object>()),
  assess: async () => incoming.azure,
}));

const APP = "http://localhost:3000";
let database: Awaited<ReturnType<typeof startDatabase>>;
let db: typeof import("@/lib/db").db;
let accounts: typeof import("@/lib/accounts/auth");
let users: typeof import("@/lib/accounts/user");
let progress: typeof import("@/lib/progress");
let score: typeof import("@/app/api/drills/[id]/score/route");

beforeAll(async () => {
  database = await startDatabase();
  Object.assign(process.env, {
    DATABASE_URL: database.url,
    BETTER_AUTH_SECRET: "a-secret-used-only-by-these-tests-0123456789",
    BETTER_AUTH_URL: APP,
    GOOGLE_CLIENT_ID: "test-client",
    GOOGLE_CLIENT_SECRET: "test-secret",
    ALLOWED_EMAILS: "Asha@Example.com, ravi@example.com",
  });
  ({ db } = await import("@/lib/db"));
  accounts = await import("@/lib/accounts/auth");
  users = await import("@/lib/accounts/user");
  progress = await import("@/lib/progress");
  score = await import("@/app/api/drills/[id]/score/route");
});
afterAll(async () => {
  await db().$disconnect();
  await database.stop();
});
beforeEach(async () => {
  incoming.headers = new Headers();
  await db().user.deleteMany();
});

const cookiesFrom = (response: Response) =>
  response.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");

/** Goes through the whole Google sign-in, with Google's reply made up here. */
async function signIn(email: string, emailVerified = true) {
  const auth = accounts.getAuth();
  const start = await auth.handler(
    new Request(`${APP}/api/auth/sign-in/social`, {
      method: "POST",
      headers: { "content-type": "application/json", origin: APP },
      body: JSON.stringify({ provider: "google", callbackURL: "/sounds", errorCallbackURL: "/sign-in" }),
    }),
  );
  const { url } = (await start.json()) as { url: string };
  const state = new URL(url).searchParams.get("state")!;

  const part = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");
  const now = Math.floor(Date.now() / 1000);
  const claims = {
    iss: "https://accounts.google.com", aud: "test-client", sub: `google-${email}`,
    name: "Test Learner", email, email_verified: emailVerified, iat: now, exp: now + 3600,
  };
  const google = vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
    const address = input instanceof Request ? input.url : String(input);
    if (!address.startsWith("https://oauth2.googleapis.com/token")) throw new Error(`Unexpected request: ${address}`);
    return Response.json({
      access_token: "google-access", refresh_token: "google-refresh", token_type: "Bearer", expires_in: 3600,
      id_token: `${part({ alg: "RS256", typ: "JWT" })}.${part(claims)}.sig`,
    });
  });
  const finish = await auth.handler(
    new Request(`${APP}/api/auth/callback/google?code=abc&state=${encodeURIComponent(state)}`, {
      headers: { cookie: cookiesFrom(start) },
    }),
  );
  google.mockRestore();
  return { to: finish.headers.get("location")!, cookie: cookiesFrom(finish) };
}

const as = (cookie: string) => {
  incoming.headers = new Headers({ cookie });
};
const makeUser = (id: string) =>
  db().user.create({ data: { id, name: id, email: `${id}@example.com`, emailVerified: true } });

describe("signing in", () => {
  it("lets an approved email in and remembers them", async () => {
    const { to, cookie } = await signIn("asha@example.com");
    expect(to).toMatch(/\/sounds$/);
    as(cookie);
    expect(await users.getUser()).toMatchObject({ name: "Test Learner", email: "asha@example.com" });
  });
  it("never stores Google's access keys", async () => {
    await signIn("asha@example.com");
    expect(await db().account.findFirst()).toMatchObject({
      providerId: "google", accessToken: null, refreshToken: null, idToken: null,
    });
  });
  it("uses the same account on the next sign-in", async () => {
    await signIn("asha@example.com");
    expect((await signIn("asha@example.com")).to).toMatch(/\/sounds$/);
    expect(await db().user.count()).toBe(1);
  });
  it("refuses other emails and creates nothing", async () => {
    const { to } = await signIn("stranger@example.com");
    expect(to).toContain("/sign-in?error=not_approved");
    expect(await db().user.count()).toBe(0);
    expect(await db().session.count()).toBe(0);
  });
  it("refuses an approved email that Google has not verified", async () => {
    expect((await signIn("asha@example.com", false)).to).toContain("error=not_approved");
  });
  it("ends access when an email is taken off the list", async () => {
    const { cookie } = await signIn("ravi@example.com");
    as(cookie);
    const before = process.env.ALLOWED_EMAILS;
    process.env.ALLOWED_EMAILS = "asha@example.com";
    expect(await users.getUser()).toBeNull();
    expect((await signIn("ravi@example.com")).to).toContain("error=not_approved");
    process.env.ALLOWED_EMAILS = before;
  });
  it("ignores a made-up sign-in cookie", async () => {
    as("better-auth.session_token=made-up.signature");
    expect(await users.getUser()).toBeNull();
  });
});

describe("saved progress", () => {
  const today = toDay(new Date());
  const [first, second] = DRILLS.map((d) => d.id);

  it("saves results for one learner only", async () => {
    await makeUser("asha");
    await makeUser("ravi");
    await progress.saveResult("asha", first, ["swapped", "clear"], today);
    expect(await progress.readProgress("asha")).toEqual({
      drills: { [first]: { lastDay: today, countedDay: today, dueOn: addDays(today, 1), streak: 0 } },
      days: { [today]: { clear: 1, swapped: 1 } },
    });
    expect(await progress.readProgress("ravi")).toEqual({ drills: {}, days: {} });
  });
  it("loses nothing when two devices save at once", async () => {
    await makeUser("asha");
    await Promise.all(DRILLS.slice(0, 6).map((d) => progress.saveResult("asha", d.id, ["clear"], today)));
    const saved = await progress.readProgress("asha");
    expect(Object.keys(saved.drills)).toHaveLength(6);
    expect(saved.days[today]).toEqual({ clear: 6, swapped: 0 });
  });
  it("copies browser progress once, however often it is sent", async () => {
    await makeUser("asha");
    await progress.saveResult("asha", first, ["clear"], today);
    const old = addDays(today, -3);
    const browser = {
      drills: {
        [first]: { lastDay: old, countedDay: old, dueOn: null, streak: 0 },
        [second]: { lastDay: old, countedDay: old, dueOn: today, streak: 1 },
        "not-a-drill": { lastDay: old, countedDay: old, dueOn: null, streak: 0 },
      },
      days: { [old]: { clear: 4, swapped: 2 } },
    };
    const once = await progress.importProgress("asha", browser);
    expect(await progress.importProgress("asha", browser)).toEqual(once);
    expect(once.drills[first].lastDay).toBe(today);
    expect(once.drills[second].dueOn).toBe(today);
    expect(once.drills["not-a-drill"]).toBeUndefined();
    expect(once.days).toEqual({ [today]: { clear: 1, swapped: 0 }, [old]: { clear: 4, swapped: 2 } });
  });
  it("refuses progress in the wrong shape", async () => {
    await makeUser("asha");
    for (const bad of [null, {}, { drills: {}, days: { "2026-02-31": { clear: 1, swapped: 0 } } }, { drills: {}, days: { [today]: { clear: -1, swapped: 0 } } }]) {
      await expect(progress.importProgress("asha", bad)).rejects.toThrow();
    }
  });
  it("accepts the learner's day only when it is close to the server's", () => {
    const now = new Date(2026, 11, 25, 12);
    expect(progress.learnerDay("2026-12-26", now)).toBe("2026-12-26");
    expect(progress.learnerDay("2027-05-01", now)).toBe("2026-12-25");
    expect(progress.learnerDay(null, now)).toBe("2026-12-25");
  });
  it("deletes everything with the account", async () => {
    await signIn("asha@example.com");
    const { id } = await db().user.findFirstOrThrow();
    await progress.saveResult(id, first, ["clear"], today);
    await db().user.delete({ where: { id } });
    const left = await Promise.all([db().session.count(), db().account.count(), db().drillProgress.count(), db().practiceDay.count()]);
    expect(left).toEqual([0, 0, 0, 0]);
  });
});

describe("scoring route", () => {
  const drill = DRILLS[0];
  const post = () =>
    score.POST(
      new Request(`${APP}/api/drills/${drill.id}/score?day=${toDay(new Date())}`, {
        method: "POST",
        body: encodeWav(new Float32Array(1600)),
      }),
      { params: Promise.resolve({ id: drill.id }) },
    );
  const sound = (name: string) => ({
    Phoneme: name,
    PronunciationAssessment: { NBestPhonemes: [{ Phoneme: name, Score: 95 }] },
  });

  it("refuses people who are signed out", async () => {
    expect((await post()).status).toBe(401);
  });
  it("scores and saves for the signed-in learner", async () => {
    incoming.azure = {
      NBest: [{ Words: drill.words.map((w) => ({ Word: w.key, Phonemes: w.sounds.map((s) => sound(s === "s" ? "s" : "ʃ")) })) }],
    } satisfies AzureResult;
    as((await signIn("asha@example.com")).cookie);
    const response = await post();
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.scores.flat()).toHaveLength(3);
    const { id } = await db().user.findFirstOrThrow();
    expect(body.progress).toEqual(await progress.readProgress(id));
    expect(Object.values(body.progress.days)).toEqual([{ clear: 3, swapped: 0 }]);
  });
});
