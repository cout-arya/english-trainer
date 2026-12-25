import { randomUUID } from "node:crypto";
import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { makeSignature } from "better-auth/crypto";
import { Client } from "pg";

const APP = "http://localhost:3101";
test.use({ baseURL: APP });

async function query(sql: string, values: unknown[] = []) {
  const client = new Client({ connectionString: "postgresql://postgres@127.0.0.1:54329/postgres?sslmode=disable" });
  await client.connect();
  try {
    return (await client.query(sql, values)).rows;
  } finally {
    await client.end();
  }
}

/** Puts a signed-in learner straight into the test database. */
async function makeLearner(name: "asha" | "ravi") {
  await query('DELETE FROM "user" WHERE "id" = $1', [name]);
  await query('INSERT INTO "user" ("id","name","email","emailVerified") VALUES ($1,$2,$3,true)', [name, `Learner ${name}`, `${name}@example.com`]);
}
async function signIn(context: BrowserContext, name: string) {
  const token = randomUUID();
  await query('INSERT INTO "session" ("id","token","userId","expiresAt","updatedAt") VALUES ($1,$2,$3, now() + interval \'1 day\', now())', [randomUUID(), token, name]);
  const signature = await makeSignature(token, "a-secret-used-only-by-these-tests-0123456789");
  await context.addCookies([{ name: "better-auth.session_token", value: encodeURIComponent(`${token}.${signature}`), url: APP }]);
}

const day = (offset: number) => {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

/** Saves progress in the browser the way the app does without an account. */
async function saveInBrowser(page: Page) {
  await page.goto("/privacy");
  await page.evaluate(
    ([yesterday, today]) =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open("sound-trainer");
        open.onupgradeneeded = () => open.result.createObjectStore("progress");
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const tx = open.result.transaction("progress", "readwrite");
          tx.objectStore("progress").put(
            {
              drills: { "phrase-publish-the-site": { lastDay: yesterday, countedDay: yesterday, dueOn: today, streak: 0 } },
              days: { [yesterday]: { clear: 1, swapped: 1 } },
            },
            "progress",
          );
          tx.oncomplete = () => { open.result.close(); resolve(); };
        };
      }),
    [day(-1), day(0)],
  );
}

test.describe.configure({ mode: "serial" });

test("practice pages and scoring need sign-in", async ({ page, request }) => {
  for (const path of ["/sounds", "/sound-test", "/settings"]) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/sign-in$/);
  }
  expect((await request.get("/api/drills/phrase-a-system-shutdown/audio")).status()).toBe(401);
  expect((await request.post("/api/drills/sip/score", { data: "x" })).status()).toBe(401);
});

test("the sign-in button goes to Google, and a refusal is explained", async ({ page }) => {
  let asked = "";
  await page.route("https://accounts.google.com/**", (route) => {
    asked = route.request().url();
    return route.fulfill({ body: "Google" });
  });
  await page.goto("/sign-in");
  await page.getByRole("button", { name: "Continue with Google" }).click();
  await page.waitForURL("https://accounts.google.com/**");
  const { searchParams } = new URL(asked);
  expect(searchParams.get("redirect_uri")).toBe(`${APP}/api/auth/callback/google`);
  expect(searchParams.get("scope")).toBe("email profile openid");

  await page.goto("/sign-in?error=not_approved");
  await expect(page.getByText("not on the approved list")).toBeVisible();
});

test("browser progress moves to the account and shows on a second device", async ({ page, context, browser }) => {
  await makeLearner("asha");
  await makeLearner("ravi");
  await saveInBrowser(page);
  await signIn(context, "asha");
  await page.goto("/sounds");
  await expect(page.getByTestId("drill")).toHaveText("publish the site");
  await expect(page.getByText("Back for review")).toBeVisible();
  expect(await query('SELECT "drillId" FROM "drill_progress" WHERE "userId" = $1', ["asha"])).toHaveLength(1);

  const phone = await browser.newContext({ baseURL: APP, viewport: { width: 360, height: 740 } });
  await signIn(phone, "asha");
  const phonePage = await phone.newPage();
  await phonePage.goto("/sounds");
  await expect(phonePage.getByTestId("drill")).toHaveText("publish the site");
  await phone.close();

  const other = await browser.newContext({ baseURL: APP });
  await signIn(other, "ravi");
  const otherPage = await other.newPage();
  await otherPage.goto("/sounds");
  await expect(otherPage.getByTestId("drill")).toHaveText("a system shutdown");
  await other.close();
});

test("warns when a result was scored but not saved", async ({ page, context }) => {
  await makeLearner("asha");
  await signIn(context, "asha");
  await page.route("**/api/drills/*/score*", (route) => {
    const good = { expected: 95, rival: 5 };
    return route.fulfill({ json: { scores: [[], [good, good], [good]], progress: null } });
  });
  await page.goto("/sounds");
  await page.getByRole("button", { name: "Record", exact: true }).click();
  await page.waitForTimeout(1500);
  await page.getByRole("button", { name: "Stop", exact: true }).click();
  await expect(page.getByText("Every S and SH was clear")).toBeVisible();
  await expect(page.getByText("This result was not saved to your account.")).toBeVisible();
});

test("signs out, and deletes the account with its progress", async ({ page, context }) => {
  await makeLearner("asha");
  await signIn(context, "asha");
  await page.goto("/settings");
  await expect(page.getByText("asha@example.com")).toBeVisible();
  await page.screenshot({ path: "test-results/settings.png", fullPage: true });
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page.getByRole("link", { name: "Start practising" })).toBeVisible();
  await page.goto("/settings");
  await expect(page).toHaveURL(/\/sign-in$/);

  await signIn(context, "asha");
  await page.goto("/settings");
  await page.getByRole("button", { name: "Delete my account" }).click();
  await page.getByRole("button", { name: "Delete everything" }).click();
  await expect(page.getByRole("link", { name: "Start practising" })).toBeVisible();
  expect(await query('SELECT 1 FROM "user" WHERE "id" = $1', ["asha"])).toHaveLength(0);
});
