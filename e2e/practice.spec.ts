import { expect, test } from "@playwright/test";
import { BASELINE_DRILLS } from "../src/lib/drills";
import { APP, makeLearner, query, signIn } from "./learners";

test.use({ baseURL: APP });

const RESUME = `Meera Shah
meera@example.com, +91 98765 43210
Final-year computer science student. Built a food ordering app with React and Node.js.
The team had three people. I wrote the cart and payment screens and tested them with 200 users.
Internship: two months as a web developer. Fixed sign-in bugs and wrote tests for the API.`;

test("a new learner sets a goal, saves a resume and gets questions", async ({ page, context }) => {
  await makeLearner("meera");
  await signIn(context, "meera");
  await page.goto("/start");
  await expect(page).toHaveURL(/\/welcome$/);

  await page.getByRole("button", { name: "Test my microphone" }).click();
  await expect(page.getByText("If you heard yourself clearly, you are ready.")).toBeVisible({ timeout: 10_000 });

  await page.getByLabel("Which job do you want?").fill("Full-stack developer");
  await page.getByLabel("30 minutes").check();
  await page.screenshot({ path: "test-results/welcome.png", fullPage: true });
  await page.getByRole("button", { name: "Set my goal" }).click();
  await expect(page).toHaveURL(/\/profile$/);
  await expect(page.getByText("Full-stack developer")).toBeVisible();

  await page.getByRole("textbox", { name: "Resume" }).fill("Too short");
  await page.getByRole("button", { name: "Save and create questions" }).click();
  await expect(page.getByText("Add more about your projects")).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Resume" })).toHaveValue("Too short");

  await page.getByRole("textbox", { name: "Resume" }).fill(RESUME);
  await page.getByRole("button", { name: "Save only" }).click();
  await expect(page.getByText("Removed from your resume: email, phone number, and name.")).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Resume" })).not.toHaveValue(/98765|@|Meera/);
  await page.screenshot({ path: "test-results/profile.png", fullPage: true });

  await page.getByRole("button", { name: "Save and create questions" }).click();
  await expect(page.getByText("Your new questions are ready.")).toBeVisible();
  await expect(page.getByText("72 questions", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Project", exact: true }).click();
  await expect(page.getByText("22 questions", { exact: true })).toBeVisible();
  await page.screenshot({ path: "test-results/questions.png" });

  await page.getByRole("textbox", { name: "Question" }).fill("Can you explain your final-year project?");
  await page.getByLabel("Type", { exact: true }).selectOption("project");
  await page.getByRole("button", { name: "Add question" }).click();
  await expect(page.getByText("23 questions", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Delete: Can you explain your final-year project?" }).click();
  await expect(page.getByText("22 questions", { exact: true })).toBeVisible();

  await page.goto("/start");
  await expect(page).toHaveURL(/\/sounds$/);
});

test("finishes the baseline test and shows five starting numbers", async ({ page, context }) => {
  await makeLearner("kabir");
  await signIn(context, "kabir");
  await page.goto("/baseline");
  await page.getByRole("button", { name: "Start the test" }).click();
  await expect(page.getByText("Step 1 of 9")).toBeVisible();
  await expect(page.getByTestId("drill")).toHaveText("a secure password sheet");

  // Azure has no stand-in, so the phrases are marked as done in the database.
  const sounds = Object.fromEntries(
    BASELINE_DRILLS.map((d, i) => [d.id, d.words.flatMap((w) => w.sounds).map((_, k) => (i < 2 && k === 0 ? "swapped" : "clear"))]),
  );
  await query('UPDATE "baseline" SET "sounds" = $1 WHERE "userId" = $2', [JSON.stringify(sounds), "kabir"]);
  await page.reload();
  await expect(page.getByText("Step 7 of 9")).toBeVisible();
  await expect(page.getByTestId("passage")).toBeVisible();

  const record = async (start: string) => {
    await page.getByRole("button", { name: start, exact: true }).click();
    await page.waitForTimeout(1500);
    await page.getByRole("button", { name: "Stop", exact: true }).click();
  };
  await record("Record");
  for (const step of [8, 9]) {
    await expect(page.getByText(`Step ${step} of 9`)).toBeVisible();
    await expect(page.getByTestId("question")).toBeHidden();
    await page.getByRole("button", { name: "Show the question" }).click();
    await expect(page.getByTestId("question")).toBeVisible();
    await page.getByLabel("Keyword 1").fill("payments");
    if (step === 8) await page.screenshot({ path: "test-results/baseline-question.png", fullPage: true });
    await record("Start answering");
  }

  const measures = page.getByTestId("measures");
  await expect(measures.getByRole("row", { name: /S and SH mix-ups/ })).toContainText("10% (2 of 21 sounds)");
  await expect(measures.getByRole("row", { name: /Long pauses/ })).toContainText("1.7 a minute");
  await expect(measures.getByRole("row", { name: /Fillers/ })).toContainText("0.9 a minute");
  await expect(measures.getByRole("row", { name: /Complete answers/ })).toContainText("2 of 2");
  await expect(measures.getByRole("row", { name: /Practice habit/ })).toContainText("0 days");
  await page.screenshot({ path: "test-results/baseline-results.png", fullPage: true });

  await page.setViewportSize({ width: 360, height: 740 });
  for (const path of ["/baseline", "/questions", "/welcome"]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await page.waitForLoadState("networkidle");
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow, path).toBe(0);
  }
});

test("a failed step keeps the recording and can be sent again", async ({ page, context }) => {
  await makeLearner("noor");
  await signIn(context, "noor");
  await query('INSERT INTO "baseline" ("id","userId","sounds") VALUES ($1,$2,$3)', [
    "noor-test", "noor", JSON.stringify(Object.fromEntries(BASELINE_DRILLS.map((d) => [d.id, ["clear"]]))),
  ]);
  await page.route("**/api/baseline/*", (route) =>
    route.fulfill({ status: 502, json: { message: "Deepgram did not answer." } }),
  );
  await page.goto("/baseline");
  await page.getByRole("button", { name: "Record", exact: true }).click();
  await page.waitForTimeout(1500);
  await page.getByRole("button", { name: "Stop", exact: true }).click();
  await expect(page.getByText("Deepgram did not answer.")).toBeVisible();
  await page.unroute("**/api/baseline/*");
  await page.getByRole("button", { name: "Send it again" }).click();
  await expect(page.getByText("Step 8 of 9")).toBeVisible();
});

test("the new pages and route need sign-in", async ({ page, request }) => {
  for (const path of ["/start", "/welcome", "/profile", "/questions", "/baseline"]) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/sign-in$/);
  }
  expect((await request.post("/api/baseline/passage", { data: "x" })).status()).toBe(401);
});
