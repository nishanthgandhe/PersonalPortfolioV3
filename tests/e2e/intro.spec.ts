import { test, expect } from "@playwright/test";

const heading = (page: import("@playwright/test").Page) => page.getByRole("heading", { level: 1 });
const hasIntro = (page: import("@playwright/test").Page) =>
  page.evaluate(() => document.documentElement.classList.contains("intro"));

test("first visit to the home page types the question, then shows the site", async ({ page }) => {
  await page.goto("/");
  expect(await hasIntro(page)).toBe(true);
  await expect(heading(page)).toBeHidden();
  await expect(page.locator("[data-intro-typed]")).toHaveText("Who is Nishanth?", { timeout: 3000 });
  await expect(heading(page)).toBeVisible({ timeout: 4000 });
  await expect(heading(page)).toContainText("Ask me anything.");
  expect(await hasIntro(page)).toBe(false);
  await expect(page.getByRole("textbox", { name: /Ask about/ })).toHaveValue("");
});

test("it plays once per visit", async ({ page }) => {
  await page.goto("/");
  await expect(heading(page)).toBeVisible({ timeout: 4000 });
  await page.reload();
  expect(await hasIntro(page)).toBe(false);
  await expect(heading(page)).toBeVisible();
});

test("a click or key press skips it", async ({ page }) => {
  await page.goto("/");
  expect(await hasIntro(page)).toBe(true);
  await page.mouse.click(200, 200);
  await expect(heading(page)).toBeVisible({ timeout: 1000 });
  expect(await hasIntro(page)).toBe(false);
});

test("links to other pages and questions in the URL skip it", async ({ page }) => {
  await page.goto("/projects");
  expect(await hasIntro(page)).toBe(false);
  const other = await page.context().newPage();
  await other.goto("/?q=What%20do%20you%20do%20for%20fun%3F");
  expect(await other.evaluate(() => document.documentElement.classList.contains("intro"))).toBe(false);
});

test.describe("reduced motion", () => {
  test.use({ reducedMotion: "reduce" });
  test("skips it", async ({ page }) => {
    await page.goto("/");
    expect(await hasIntro(page)).toBe(false);
    await expect(heading(page)).toBeVisible();
  });
});
