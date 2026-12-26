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

  // Azure's sound check has no stand-in, so its result is put in the database.
  await query(`UPDATE "turn" SET "sounds" = '{"score":85,"checked":20,"weak":[{"word":"payment","score":30}]}' WHERE "speaker" = 'learner' AND "conversationId" IN (SELECT "id" FROM "conversation" WHERE "userId" = 'tara')`);
  await page.getByRole("button", { name: "End the talk" }).click();
  await expect(page.getByRole("heading", { name: "You spoke for 1 min 10 sec" })).toBeVisible();
  await expect(page.getByText("You explained your app clearly.")).toBeVisible();

  // The mistakes are marked in the talk and explained below, and invented ones are not shown.
  const talk = page.getByRole("region", { name: "Your whole conversation" });
  await expect(talk.getByRole("link")).toHaveText([/I built the payment screen.*1/, /a shopping app.*2/]);
  await expect(talk.getByText("I built the payment screen for an online shopping app.")).toBeVisible();
  await expect(page.getByRole("region", { name: /^Grammar and sentences/ })).toContainText("I have built the payment screen");
  await expect(page.getByRole("region", { name: /^Vocabulary/ })).toContainText("an online shopping app");
  await expect(page.getByRole("region", { name: /^Fluency and confidence/ })).toContainText("70 seconds on average");
  await expect(page.getByText("This must never be shown")).toBeHidden();

  // The mentor talks through every part without another click.
  await page.getByRole("button", { name: "Listen to my mentor" }).click();
  await expect(page.getByTestId("mentor-part")).toHaveText("Part 1 of 4: Hello");
  await expect(page.getByTestId("mentor-part")).toHaveText("Part 2 of 4: Finished work", { timeout: 10_000 });
  await page.getByRole("button", { name: "Pause" }).click();
  await page.screenshot({ path: "test-results/talk-report.png", fullPage: true });
  await page.getByRole("button", { name: "Next" }).click();
  await expect(page.getByTestId("mentor-part")).toHaveText("Part 3 of 4: Words to say clearly");
  await expect(page.getByRole("region", { name: /^Pronunciation/ })).toContainText("say PAY-ment");
  await talk.getByRole("button", { name: "Hear myself" }).click();
  await expect(talk.getByRole("button", { name: "Stop" })).toBeVisible();

  // The report is stored, and opens again from the Reports page.
  await page.getByRole("link", { name: "Reports", exact: true }).click();
  await page.getByRole("link", { name: /My day.*2 mistakes explained/ }).click();
  // It remembers where the lesson was stopped, until the page is loaded again.
  await expect(page.getByRole("button", { name: "Continue" })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("button", { name: "Listen to my mentor" })).toBeVisible();
  await page.setViewportSize({ width: 360, height: 740 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
  await page.screenshot({ path: "test-results/talk-report-phone.png", fullPage: true });
  await page.setViewportSize({ width: 1280, height: 720 });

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
  await query('INSERT INTO "correction" ("id","userId","conversationId","said","better","reason") VALUES ($1,$2,$3,$4,$5,$6)', ["owners-fix", "owner", "owners-talk", "a", "b", "c"]);
  expect((await page.request.get("/api/voice/correction/owners-fix")).status()).toBe(404);
  expect((await page.request.post("/api/talk/owners-talk/report")).status()).toBe(404);
  await page.goto("/talk/owners-talk");
  await expect(page.getByText("A private line")).toBeHidden();
  expect((await page.request.get("/api/voice/turn/owners-turn")).status()).toBe(404);
});
