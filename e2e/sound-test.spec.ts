import { expect, test, type Page } from "@playwright/test";

const soundOf = (word: string) => (/^sh|sh$/.test(word) ? "sh" : "s");

type Score = { expected: number; rival: number };

/** Answers scoring requests the way a perfect scorer would. */
async function fakeAzure(page: Page, heard: () => "s" | "sh") {
  const sent: string[] = [];
  let open = 0;
  let mostOpen = 0;
  await page.route("**/api/drills/*/score", async (route) => {
    mostOpen = Math.max(mostOpen, ++open);
    const word = route.request().url().split("/").at(-2)!;
    sent.push(word);
    const expected = soundOf(word);
    const score: Score =
      expected === heard() ? { expected: 95, rival: 10 } : { expected: 10, rival: 95 };
    await new Promise((resolve) => setTimeout(resolve, 30));
    open--;
    await route.fulfill({ json: { score } });
  });
  return { sent, mostOpen: () => mostOpen };
}

async function recordAndChoose(page: Page, sound: "S" | "SH") {
  await page.getByRole("button", { name: "Record", exact: true }).click();
  await page.getByRole("button", { name: `I hear ${sound}`, exact: true }).click();
}

test("records a word, scores it twice and keeps it after a reload", async ({ page }) => {
  const azure = await fakeAzure(page, () => "sh");
  await page.goto("/sound-test");
  await expect(page.getByTestId("word")).toHaveText("sip");
  await recordAndChoose(page, "SH");

  await expect(page.getByText("1 of 30 words done")).toBeVisible();
  await expect(page.getByRole("row", { name: /Azure was correct/ })).toContainText("100% (2 of 2)");
  await expect(page.getByRole("row", { name: /You said the sound shown/ })).toContainText("0 of 1");
  expect(azure.sent).toEqual(["sip", "ship"]);
  expect(azure.mostOpen()).toBe(1);

  await page.reload();
  await expect(page.getByText("1 of 30 words done")).toBeVisible();
  await expect(page.getByRole("button", { name: "sip, heard as SH" })).toBeVisible();
});

test("explains a scoring failure and scores the saved word later", async ({ page }) => {
  let broken = true;
  await page.route("**/api/drills/*/score", (route) =>
    broken
      ? route.fulfill({ status: 502, json: { code: "bad_key", message: "Azure refused the key." } })
      : route.fulfill({ json: { score: { expected: 90, rival: 5 } } }),
  );
  await page.goto("/sound-test");
  await recordAndChoose(page, "S");
  await expect(page.getByText("Azure refused the key.")).toBeVisible();
  broken = false;
  await page.getByRole("button", { name: "Score saved recordings" }).click();
  await expect(page.getByRole("row", { name: /Azure was correct/ })).toContainText("50% (1 of 2)");
  await expect(page.getByText("Azure refused the key.")).toBeHidden();
});

test("gives a verdict after all 30 words, then clears everything", async ({ page }) => {
  test.setTimeout(180_000);
  // Each word is scored twice, starting with the word that was shown.
  let requests = 0;
  let heard: "s" | "sh" = "s";
  await page.route("**/api/drills/*/score", async (route) => {
    const expected = soundOf(route.request().url().split("/").at(-2)!);
    if (requests++ % 2 === 0) heard = expected;
    await route.fulfill({
      json: { score: expected === heard ? { expected: 95, rival: 10 } : { expected: 10, rival: 95 } },
    });
  });
  await page.goto("/sound-test");
  for (let i = 0; i < 30; i++) {
    await expect(page.getByText(`${i} of 30 words done`)).toBeVisible();
    const word = await page.getByTestId("word").innerText();
    await recordAndChoose(page, soundOf(word) === "s" ? "S" : "SH");
  }
  await expect(page.getByRole("heading", { name: "All 30 words are recorded" })).toBeVisible();
  await expect(page.getByTestId("verdict")).toContainText("Azure passed");
  await expect(page.getByRole("row", { name: /Azure was correct/ })).toContainText("100% (60 of 60)");
  await page.screenshot({ path: "test-results/finished.png", fullPage: true });

  page.on("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Delete recordings and start again" }).click();
  await expect(page.getByText("0 of 30 words done")).toBeVisible();
  await page.reload();
  await expect(page.getByText("0 of 30 words done")).toBeVisible();
});

test("the scoring route refuses bad requests", async ({ request }) => {
  const post = (word: string, data: Buffer, headers = {}) =>
    request.post(`/api/drills/${word}/score`, { data, headers });
  expect((await post("banana", Buffer.from("x"))).status()).toBe(404);
  expect((await post("sip", Buffer.from("not audio"))).status()).toBe(400);
  expect((await post("sip", Buffer.alloc(400_000))).status()).toBe(413);
  expect((await post("sip", Buffer.from("x"), { "sec-fetch-site": "cross-site" })).status()).toBe(403);
});
