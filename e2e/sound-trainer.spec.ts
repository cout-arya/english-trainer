import { expect, test, type Page } from "@playwright/test";
import { findDrill } from "../src/lib/drills";

type Outcome = "clear" | "swapped" | "unsure";
const SCORES = {
  clear: { expected: 95, rival: 5 },
  swapped: { expected: 5, rival: 95 },
  unsure: null,
};

/** Gives the first sound in the phrase this outcome. All others are clear. */
async function fakeAzure(page: Page, outcome: () => Outcome) {
  await page.route("**/api/drills/*/score*", async (route) => {
    const drill = findDrill(route.request().url().split("/").at(-2)!)!;
    let first = true;
    const scores = drill.words.map((word) =>
      word.sounds.map(() => {
        const score = SCORES[first ? outcome() : "clear"];
        first = false;
        return score;
      }),
    );
    await route.fulfill({ json: { scores } });
  });
}

async function record(page: Page, button = "Record") {
  await page.getByRole("button", { name: button, exact: true }).click();
  // The recorded voice needs a moment before the clip is loud enough to use.
  await page.waitForTimeout(1500);
  await page.getByRole("button", { name: "Stop", exact: true }).click();
}

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });

test("a missed phrase returns the next day, even after a clear retry", async ({ page }) => {
  await page.clock.install({ time: new Date(2026, 11, 31, 10) });
  let outcome: Outcome = "swapped";
  await fakeAzure(page, () => outcome);
  await page.goto("/sounds");
  await expect(page.getByTestId("drill")).toHaveText("a system shutdown");
  await expect(page.getByText("1 of 8 today")).toBeVisible();

  await record(page);
  await expect(page.getByTestId("feedback")).toContainText("In system, your S sounded like SH.");
  await expect(page.getByTestId("feedback")).toContainText("comes back tomorrow");
  await page.screenshot({ path: "test-results/trainer-swapped.png", fullPage: true });

  outcome = "clear";
  await record(page, "Record again");
  await expect(page.getByTestId("feedback")).toContainText("Every S and SH was clear");
  await button(page, "Next").click();
  await expect(page.getByTestId("drill")).toHaveText("session storage");

  // One phrase is done, so seven are left after a reload on the same day.
  await page.reload();
  await expect(page.getByText("1 of 7 today")).toBeVisible();
  await expect(page.getByTestId("drill")).toHaveText("session storage");

  await page.clock.setSystemTime(new Date(2027, 0, 1, 9));
  await page.reload();
  await expect(page.getByTestId("drill")).toHaveText("a system shutdown");
  await expect(page.getByText("Back for review")).toBeVisible();
});

test("an unsure result is not counted as a mistake", async ({ page }) => {
  await fakeAzure(page, () => "unsure");
  await page.goto("/sounds");
  await record(page);
  await expect(page.getByTestId("feedback")).toContainText("not sure about system");
  await expect(page.getByTestId("feedback")).toContainText("not counted as a mistake");
  await expect(button(page, "Record again")).toBeVisible();
});

test("a scoring failure keeps the recording and can be retried", async ({ page }) => {
  await page.route("**/api/drills/*/score*", (route) =>
    route.fulfill({ status: 429, json: { code: "limit", message: "The Azure limit was reached." } }),
  );
  await page.goto("/sounds");
  await record(page);
  await expect(page.getByText("The Azure limit was reached.")).toBeVisible();
  await page.unroute("**/api/drills/*/score*");
  await fakeAzure(page, () => "clear");
  await button(page, "Score it again").click();
  await expect(page.getByTestId("feedback")).toContainText("Every S and SH was clear");
  await expect(page.getByText("The Azure limit was reached.")).toBeHidden();
});

test("finishes the day with a summary, then offers more", async ({ page }) => {
  let outcome: Outcome = "swapped";
  await fakeAzure(page, () => outcome);
  await page.goto("/sounds");
  await record(page);
  await expect(page.getByTestId("feedback")).toBeVisible();
  await button(page, "Next").click();
  outcome = "clear";
  await record(page);
  await expect(page.getByTestId("feedback")).toBeVisible();
  await button(page, "Next").click();
  for (let i = 3; i < 8; i++) {
    await expect(page.getByText(`${i} of 8 today`)).toBeVisible();
    await button(page, "Skip").click();
  }
  await button(page, "Finish").click();
  // "a system shutdown" has 3 sounds and "session storage" has 3.
  await expect(page.getByTestId("mix-ups")).toContainText("You swapped 1 of 6");
  await expect(page.getByRole("listitem")).toContainText("a system shutdown");
  await page.screenshot({ path: "test-results/trainer-summary.png", fullPage: true });
  await button(page, "Practise more").click();
  await expect(page.getByText("1 of 8 today")).toBeVisible();
});

test("fits a phone screen", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await fakeAzure(page, () => "swapped");
  await page.goto("/sounds");
  await record(page);
  await expect(page.getByTestId("feedback")).toBeVisible();
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBe(0);
  await page.screenshot({ path: "test-results/trainer-phone.png", fullPage: true });
});

test("the drill routes refuse bad requests", async ({ request }) => {
  const crossSite = { headers: { "sec-fetch-site": "cross-site" } };
  expect((await request.get("/api/drills/banana/audio")).status()).toBe(404);
  expect((await request.get("/api/drills/phrase-a-system-shutdown/audio", crossSite)).status()).toBe(403);
  const bad = await request.post("/api/drills/phrase-a-system-shutdown/score", { data: Buffer.from("x") });
  expect(bad.status()).toBe(400);
});
