import { expect, test } from "@playwright/test";
import { APP, makeLearner, query, signIn } from "./learners";

test.use({ baseURL: APP });

const REPLY = "That sounds useful. Who did you build it for?";

test("talks by itself, offers help, and ends with a report", async ({ page, context }) => {
  await makeLearner("tara");
  await signIn(context, "tara");
  await page.goto("/start");
  await expect(page).toHaveURL(/\/talk$/);
  await page.screenshot({ path: "test-results/talk-topics.png", fullPage: true });
  await page.getByText("Dev", { exact: true }).click();
  await page.getByRole("button", { name: "Talk about my day" }).click();
  await expect(page).toHaveURL(/\/talk\/\w+$/);
  await expect(page.getByTestId("partner-line")).toContainText("day");

  // The microphone opens without a click once the partner has spoken.
  const done = page.getByRole("button", { name: "I’m done" });
  await expect(done).toBeVisible({ timeout: 10_000 });
  await page.getByRole("button", { name: "Help me start" }).click();
  await expect(page.getByTestId("help")).toContainText("My day is going…");
  await page.waitForTimeout(1200);
  await page.screenshot({ path: "test-results/talk.png", fullPage: true });
  await done.click();
  await expect(page.getByTestId("partner-line")).toHaveText(REPLY);
  await expect(page.getByTestId("spoken")).toHaveText("You have spoken for 1 min 10 sec");
  await expect(page.getByTestId("help")).toBeHidden();

  // The next turn starts by itself too. A reload keeps the talk.
  await expect(done).toBeVisible({ timeout: 10_000 });
  await page.reload();
  await expect(page.getByTestId("partner-line")).toHaveText(REPLY);
  await page.getByText("What we said so far").click();
  await expect(page.getByText("I built the payment screen for a shopping app.")).toBeVisible();

  await page.getByRole("button", { name: "End the talk" }).click();
  await expect(page.getByRole("heading", { name: "You spoke for 1 min 10 sec" })).toBeVisible();
  await expect(page.getByText("You explained your app clearly.")).toBeVisible();
  await expect(page.getByTestId("corrections").getByRole("listitem")).toHaveCount(1);
  await expect(page.getByTestId("corrections")).toContainText("I built the payment screen by myself");
  await page.getByRole("button", { name: "Hear it" }).click();
  await expect(page.getByRole("button", { name: "Playing" })).toBeVisible();
  await page.screenshot({ path: "test-results/talk-report.png", fullPage: true });

  await page.getByRole("link", { name: "Talk again" }).click();
  await expect(page.getByText("The learner is building a shopping app.")).toBeVisible();
  await expect(page.getByRole("link", { name: /My day/ })).toContainText("you spoke for 1 min 10 sec");
  await page.getByRole("button", { name: "Forget all of this" }).click();
  await expect(page.getByText("The learner is building a shopping app.")).toBeHidden();
  expect(await query('SELECT 1 FROM "memory" WHERE "userId" = $1', ["tara"])).toHaveLength(0);
});

test("a failed reply keeps what was said, and turning off automatic listening waits", async ({ page, context }) => {
  await makeLearner("ishan");
  await signIn(context, "ishan");
  await page.goto("/talk");
  await page.getByRole("button", { name: /^Food/ }).click();
  const done = page.getByRole("button", { name: "I’m done" });
  await expect(done).toBeVisible({ timeout: 10_000 });
  await page.getByLabel(/Keep the talk going by itself/).uncheck();
  await page.route("**/api/talk/*", (route) => route.fulfill({ status: 503, json: { message: "Gemini did not answer." } }));
  await page.waitForTimeout(1200);
  await done.click();
  await expect(page.getByText("Gemini did not answer.")).toBeVisible();
  await page.unroute("**/api/talk/*");
  await page.getByRole("button", { name: "Send it again" }).click();
  await expect(page.getByTestId("partner-line")).toHaveText(REPLY);
  await expect(page.getByText("Press Speak when you are ready")).toBeVisible({ timeout: 10_000 });
  await page.waitForTimeout(800);
  await expect(done).toBeHidden();
});

test("other people cannot open a talk", async ({ page, context, request }) => {
  await makeLearner("owner");
  await makeLearner("visitor");
  await query('INSERT INTO "conversation" ("id","userId","topic","partner","day") VALUES ($1,$2,$3,$4,$5)', ["owners-talk", "owner", "day", "anu", "2026-12-26"]);
  await query('INSERT INTO "turn" ("id","conversationId","position","speaker","text") VALUES ($1,$2,0,$3,$4)', ["owners-turn", "owners-talk", "partner", "A private line"]);
  expect((await request.get("/api/voice/turn/owners-turn")).status()).toBe(401);
  await signIn(context, "visitor");
  await page.goto("/talk/owners-talk");
  await expect(page.getByText("A private line")).toBeHidden();
  expect((await page.request.get("/api/voice/turn/owners-turn")).status()).toBe(404);
});
