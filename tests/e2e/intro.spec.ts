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
  await expect(page.getByRole("textbox", { name: /^Ask NishanthLM about/ })).toHaveValue("");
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

test("the handoff is one overlapping motion, not a cut", async ({ page }) => {
  await page.goto("/");
  await page.waitForFunction(() => !document.documentElement.classList.contains("intro"), null, { timeout: 4000 });
  const state = await page.evaluate(() => {
    const running = (el: Element | null) =>
      !!el && el.getAnimations({ subtree: false }).some((a) => a.playState === "running" || a.pending);
    const box = document.querySelector("section[aria-label='Chat'] form");
    const glide = box?.getAnimations().find((a) => a.playState === "running" || a.pending);
    const timing = glide?.effect?.getComputedTiming();
    return {
      typedStillThere: !!document.querySelector("[data-intro-typed]"),
      boxGliding: !!glide,
      glideMs: Number(timing?.duration ?? 0),
      // the sidebar on desktop, the top bar on phones
      sidebarMoving: [...document.querySelectorAll("aside, header")].some(
        (el) => getComputedStyle(el).display !== "none" && running(el),
      ),
    };
  });
  expect(state.typedStillThere).toBe(true);
  expect(state.boxGliding).toBe(true);
  expect(state.glideMs).toBeGreaterThanOrEqual(900);
  expect(state.sidebarMoving).toBe(true);
});

test("the intro plays on warm paper", async ({ page }) => {
  await page.goto("/");
  expect(await hasIntro(page)).toBe(true);
  expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe("rgb(245, 241, 232)");
  const box = page.locator("[data-intro-typed]").locator("xpath=ancestor::form[1]");
  const bg = await page.evaluate(() => {
    const t = document.querySelector("[data-intro-typed]");
    let el: Element | null = t;
    while (el && getComputedStyle(el).backgroundColor === "rgba(0, 0, 0, 0)") el = el.parentElement;
    return el ? getComputedStyle(el).backgroundColor : "";
  });
  void box;
  expect(bg).toBe("rgb(251, 249, 244)");
});
