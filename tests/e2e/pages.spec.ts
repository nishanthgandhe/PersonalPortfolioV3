import { test, expect } from "@playwright/test";

test("experience lists Capital One first with its details", async ({ page }) => {
  await page.goto("/experience");
  await expect(page.locator("main article[id]").first()).toHaveAttribute("id", "capital-one");
  await expect(page.locator("main article[id]")).toHaveCount(6);
  await expect(page.getByText(/Spring Boot/).first()).toBeVisible();
});

test("experience anchors from chat sources land on the job", async ({ page }) => {
  await page.goto("/experience#state-farm");
  await expect(page.locator("#state-farm")).toBeInViewport();
});

test("résumé offers a download and readable text", async ({ page }) => {
  await page.goto("/resume");
  await expect(page.getByRole("link", { name: /download/i })).toHaveAttribute("href", "/resume.pdf");
  await expect(page.getByRole("main").getByText(/Texas A&M University/).first()).toBeVisible();
});

test("placeholder notes don't leak instructions", async ({ page }) => {
  await page.goto("/about");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("About me");
  await expect(page.getByRole("main").getByText(/write|template|placeholder/i)).toHaveCount(0);
});

test("contact lists email, LinkedIn and GitHub from the résumé file", async ({ page }) => {
  await page.goto("/contact");
  const main = page.getByRole("main");
  await expect(main.getByRole("link", { name: /nishanth\.gandhe@gmail\.com/ })).toHaveAttribute("href", "mailto:nishanth.gandhe@gmail.com");
  await expect(main.getByRole("link", { name: /LinkedIn/ })).toBeVisible();
  await expect(main.getByRole("link", { name: /GitHub/ })).toBeVisible();
});

test("pages have their own titles", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle("Nishanth Gandhe");
  await page.goto("/experience");
  await expect(page).toHaveTitle(/Experience/);
});

test("robots disallows the API", async ({ request }) => {
  expect(await (await request.get("/robots.txt")).text()).toMatch(/Disallow: \/api\//);
});
