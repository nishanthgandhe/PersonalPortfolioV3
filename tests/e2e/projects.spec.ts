import { test, expect } from "./fixtures";

test("unknown project shows the not-found page and is not indexed", async ({ page }) => {
  await page.goto("/projects/nope");
  await expect(page.getByRole("heading", { name: "That page doesn't exist" })).toBeVisible();
  expect(await page.locator('meta[name="robots"][content*="noindex"]').count()).toBeGreaterThan(0);
  await expect(page.getByRole("main").getByRole("link", { name: "See all projects" })).toHaveAttribute("href", "/projects");
});

test("main list has no Capital One; hobby work sits in a compact More projects section", async ({ page }) => {
  await page.goto("/projects");
  const main = page.getByRole("main");
  const grid = main.getByRole("list", { name: "Projects" });
  await expect(grid.getByRole("heading", { name: "XMLGenius" })).toBeVisible();
  await expect(grid.getByRole("heading", { name: /driver's license|Capital One/i })).toHaveCount(0);
  const more = main.getByRole("region", { name: "More projects" });
  await expect(more).toBeVisible();
  await expect(more.locator("li")).toHaveCount(10);
  await expect(more.getByRole("link", { name: /Dr\. Strange/ })).toHaveAttribute("href", "https://github.com/nishanthgandhe/DrStrangeMagicHands");
  await expect(more.getByRole("button")).toHaveCount(0);
});

test("a More projects anchor lands on that project", async ({ page }) => {
  await page.goto("/projects#dr-strange-hands");
  await expect(page.locator("#dr-strange-hands")).toBeInViewport();
});

test("More projects have no detail page", async ({ page }) => {
  await page.goto("/projects/dr-strange-hands");
  await expect(page.getByRole("heading", { name: "That page doesn't exist" })).toBeVisible();
});

const cards = (page: import("@playwright/test").Page) => page.getByRole("list", { name: "Projects" }).getByRole("link");
const panel = (page: import("@playwright/test").Page, name: string) => page.getByRole("dialog", { name });
/** After hydration the panel moves out of <main> to <body>; only then do Esc and focus handling run. */
const hydratedPanel = (page: import("@playwright/test").Page) =>
  expect.poll(() => page.evaluate(() => { const d = document.querySelector('[role="dialog"]'); return !!d && d.closest("main") === null; })).toBe(true);


test("featured projects are diagram cards in order", async ({ page }) => {
  await page.goto("/projects");
  const headings = page.getByRole("list", { name: "Projects" }).getByRole("heading", { level: 2 });
  await expect(headings.nth(0)).toHaveText("Heimdall");
  await expect(headings.nth(1)).toHaveText("NishanthLM");
  await expect(headings.nth(2)).toHaveText("CryptoPipeline");
  await expect(cards(page).first().locator("svg").first()).toBeVisible();
  await expect(cards(page)).toHaveCount(12);
});

test("card diagrams draw in when scrolled to", async ({ page }) => {
  await page.goto("/projects");
  await expect(cards(page).first().locator("figure")).toHaveAttribute("data-drawn", "true", { timeout: 3000 });
});

test("clicking a card opens the panel and updates the URL", async ({ page }) => {
  await page.goto("/projects");
  await cards(page).filter({ hasText: "CryptoPipeline" }).click();
  await expect(page).toHaveURL(/\/projects\/cryptopipeline$/);
  const p = panel(page, "CryptoPipeline");
  await expect(p).toBeVisible();
  await expect(p.getByRole("list", { name: "Results" }).getByText("99.9% uptime")).toBeVisible();
  await expect(p.getByRole("heading", { name: "The problem" })).toBeVisible();
  await expect(p.getByRole("link", { name: "Live site" })).toBeVisible();
  await expect(p.getByRole("link", { name: "GitHub" })).toBeVisible();
});

test("Back, Esc and the close button close the panel", async ({ page }) => {
  await page.goto("/projects");
  const card = cards(page).filter({ hasText: "CryptoPipeline" });
  const p = panel(page, "CryptoPipeline");
  await card.click();
  await expect(p).toBeVisible();
  await page.goBack();
  await expect(p).toBeHidden();
  await expect(page).toHaveURL(/\/projects$/);
  await card.click();
  await expect(p).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(p).toBeHidden();
  await expect(page).toHaveURL(/\/projects$/);
  await card.click();
  await p.getByRole("link", { name: "Close" }).click();
  await expect(p).toBeHidden();
  await expect(page).toHaveURL(/\/projects$/);
});

test("Esc returns focus to the card, and Tab stays inside the open panel", async ({ page }) => {
  await page.goto("/projects");
  const card = cards(page).filter({ hasText: "CryptoPipeline" });
  await card.click();
  const p = panel(page, "CryptoPipeline");
  await expect(p).toBeVisible();
  for (let i = 0; i < 25; i++) {
    await page.keyboard.press("Tab");
    expect(await p.evaluate((el) => el.contains(document.activeElement))).toBe(true);
  }
  await page.keyboard.press("Escape");
  await expect(p).toBeHidden();
  await expect(card).toBeFocused();
});

test("Next moves to the following project", async ({ page }) => {
  await page.goto("/projects/heimdall");
  await panel(page, "Heimdall").getByRole("button", { name: "Next: NishanthLM" }).click();
  await expect(panel(page, "NishanthLM")).toBeVisible();
  await expect(page).toHaveURL(/\/projects\/site-chat$/);
});

test("deep link opens the panel", async ({ page }) => {
  await page.goto("/projects/heimdall");
  const p = panel(page, "Heimdall");
  await expect(p).toBeVisible();
  // The panel covers the window's full height on the right, above the chat box.
  const vp = page.viewportSize()!;
  await expect.poll(async () => { const b = (await p.boundingBox())!; return [Math.round(b.y), Math.round(b.x + b.width), Math.round(b.height)]; })
    .toEqual([0, vp.width, vp.height]);
  expect(await page.evaluate(() => { const b = document.querySelector('[role="dialog"]')!.getBoundingClientRect();
    const el = document.elementFromPoint(b.left + b.width / 2, window.innerHeight - 30); return !!el && !!el.closest('[role="dialog"]'); })).toBe(true);
  await expect(p.getByRole("link", { name: "Demo video" })).toBeVisible();
});

test("leaving with the panel open releases the scroll lock", async ({ page }) => {
  // The panel is modal, so the way out of Projects with it open is the browser's Back button.
  await page.goto("/experience");
  await page.goto("/projects");
  await cards(page).filter({ hasText: "Heimdall" }).click();
  await expect(panel(page, "Heimdall")).toBeVisible();
  expect(await page.evaluate(() => getComputedStyle(document.body).overflow)).toBe("hidden");
  await page.goBack();
  await page.goBack();
  await expect(page).toHaveURL(/\/experience$/);
  // Back to /experience is a full page load: the URL changes before the new document has a body.
  await page.waitForLoadState("domcontentloaded");
  await expect.poll(() => page.evaluate(() => (document.body ? getComputedStyle(document.body).overflow : "loading"))).not.toMatch(/hidden|loading/);
  const before = await page.evaluate(() => window.scrollY);
  await page.mouse.wheel(0, 600);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(before);
});

test("closing a panel opened from a shared link puts focus on that project's card", async ({ page }) => {
  await page.goto("/projects/heimdall");
  await hydratedPanel(page);
  await page.keyboard.press("Escape");
  await expect(panel(page, "Heimdall")).toHaveCount(0);
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("href"));
  expect(focused).toBe("/projects/heimdall");
});

test("the tab title follows the open project", async ({ page }) => {
  await page.goto("/projects");
  const start = await page.title();
  await cards(page).filter({ hasText: "Heimdall" }).click();
  await expect(panel(page, "Heimdall")).toBeVisible();
  await expect(page).toHaveTitle(/^Heimdall · /);
  await page.keyboard.press("Escape");
  await expect(page).toHaveTitle(start);
});

test("a panel from a shared link is simply there; a clicked card slides it in", async ({ page }) => {
  await page.goto("/projects/heimdall");
  const dlg = panel(page, "Heimdall");
  await hydratedPanel(page);
  expect(await dlg.evaluate((el) => el.closest("[data-instant]") !== null)).toBe(true);
  await page.keyboard.press("Escape");
  await cards(page).filter({ hasText: "CryptoPipeline" }).click();
  expect(await panel(page, "CryptoPipeline").evaluate((el) => el.closest("[data-instant]") === null)).toBe(true);
});

test("More projects anchors exist once, even after visiting a project link and then Projects", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop");
  await page.goto("/projects/heimdall");
  await hydratedPanel(page);
  await page.keyboard.press("Escape");
  await expect(panel(page, "Heimdall")).toHaveCount(0);
  await page.getByRole("navigation").getByRole("link", { name: "Experience" }).click();
  await expect(page).toHaveURL(/\/experience$/);
  await page.getByRole("navigation").getByRole("link", { name: "Projects" }).click();
  await expect(page).toHaveURL(/\/projects$/);
  expect(await page.evaluate(() => document.querySelectorAll("#dr-strange-hands").length)).toBe(1);
  expect(await page.evaluate(() => document.querySelectorAll("#more-projects").length)).toBe(1);
});
