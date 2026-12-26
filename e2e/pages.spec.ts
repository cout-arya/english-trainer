import { expect, test } from "@playwright/test";

test("the home page leads to practice without an account", async ({ page }) => {
  await page.goto("/");
  await page.screenshot({ path: "test-results/home.png", fullPage: true });
  await page.getByRole("link", { name: "Start talking" }).click();
  await expect(page.getByTestId("drill")).toHaveText("a system shutdown");
  await page.goto("/sign-in");
  await expect(page.getByText("Sign-in is not set up yet.")).toBeVisible();
});

test("a drill is still there after visiting another page", async ({ page }) => {
  await page.goto("/sounds");
  await page.getByRole("button", { name: "Skip" }).click();
  await expect(page.getByTestId("drill")).toHaveText("session storage");
  await page.getByRole("link", { name: "Profile and settings" }).click();
  await expect(page.getByRole("heading", { name: "Profile" })).toBeVisible();
  await page.goBack();
  await expect(page.getByTestId("drill")).toHaveText("session storage");
});

test("every page fits a phone", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  for (const path of ["/", "/sign-in", "/privacy", "/sounds", "/sound-test", "/settings", "/profile", "/welcome", "/questions", "/today", "/progress", "/puzzles", "/badges"]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow, path).toBe(0);
    if (path === "/") await page.screenshot({ path: "test-results/home-phone.png", fullPage: true });
  }
});
