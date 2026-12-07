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

// With Cache Components the shell streams first, so a missing project is a "soft 404":
// the not-found page plus a noindex tag (see next/dist/docs .../loading.md#status-codes).
test("unknown project shows the not-found page and is not indexed", async ({ page }) => {
  await page.goto("/projects/nope");
  await expect(page.getByRole("heading", { name: "That page doesn't exist" })).toBeVisible();
  await expect(page.locator('meta[name="robots"][content*="noindex"]')).toHaveCount(1);
  await expect(page.getByRole("main").getByRole("link", { name: "See all projects" })).toHaveAttribute("href", "/projects");
});
