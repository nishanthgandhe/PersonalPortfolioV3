import { test, expect } from "@playwright/test";

test("lists featured projects first and opens one in place", async ({ page }) => {
  await page.goto("/projects");
  const rows = page.getByRole("main").getByRole("button", { expanded: false });
  await expect(rows.first()).toContainText("Heimdall");
  await page.getByRole("button", { name: /CryptoPipeline/ }).click();
  await expect(page.getByRole("button", { name: /CryptoPipeline/ })).toHaveAttribute("aria-expanded", "true");
  await expect(page).toHaveURL(/\/projects\/cryptopipeline$/);
  await expect(page.getByText("one day in the pipeline")).toBeVisible();
  await expect(page.getByText("<200 ms").first()).toBeVisible();
});

test("opening another project closes the first and updates the URL", async ({ page }) => {
  await page.goto("/projects/heimdall");
  await page.getByRole("button", { name: /Stellar Fingerprints/ }).click();
  await expect(page).toHaveURL(/\/projects\/stellar-fingerprints$/);
  await expect(page.getByRole("button", { name: /Heimdall/ })).toHaveAttribute("aria-expanded", "false");
});

test("deep link opens the project", async ({ page }) => {
  await page.goto("/projects/heimdall");
  await expect(page.getByRole("button", { name: /Heimdall/ })).toHaveAttribute("aria-expanded", "true");
  await expect(page.getByRole("link", { name: "Demo video" })).toBeVisible();
});

// With Cache Components the shell can stream before notFound() runs, so the status isn't reliably 404
// (see next/dist/docs .../loading.md#status-codes). What matters: the not-found page, and noindex.
test("unknown project shows the not-found page and is not indexed", async ({ page }) => {
  await page.goto("/projects/nope");
  await expect(page.getByRole("heading", { name: "That page doesn't exist" })).toBeVisible();
  expect(await page.locator('meta[name="robots"][content*="noindex"]').count()).toBeGreaterThan(0);
  await expect(page.getByRole("main").getByRole("link", { name: "See all projects" })).toHaveAttribute("href", "/projects");
});

test("main list has no Capital One; hobby work sits in a compact More projects section", async ({ page }) => {
  await page.goto("/projects");
  const main = page.getByRole("main");
  await expect(main.getByRole("button", { name: /XMLGenius/ })).toBeVisible();
  await expect(main.getByRole("button", { name: /driver's license|Capital One/i })).toHaveCount(0);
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
