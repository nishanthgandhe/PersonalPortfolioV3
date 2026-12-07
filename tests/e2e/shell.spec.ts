import { test, expect } from "@playwright/test";

test("sidebar lists tabs in order and marks the active one", async ({ page }, info) => {
  test.skip(info.project.name === "phone");
  await page.goto("/projects");
  const nav = page.getByRole("navigation", { name: "Main" });
  await expect(nav.getByRole("link")).toHaveText(["Ask me", "Projects", "Experience", "About me", "Resume", "Contact"]);
  await expect(nav.getByRole("link", { name: "Projects" })).toHaveAttribute("aria-current", "page");
  await expect(nav.getByRole("link", { name: "Ask me" })).not.toHaveAttribute("aria-current", "page");
});

test("sidebar shows contact links from the Resume file", async ({ page }, info) => {
  test.skip(info.project.name === "phone");
  await page.goto("/");
  await expect(page.getByRole("complementary").getByRole("link", { name: "GitHub" })).toHaveAttribute("href", "https://github.com/nishanthgandhe");
});

test("phone menu opens and navigates", async ({ page }, info) => {
  test.skip(info.project.name !== "phone");
  await page.goto("/");
  const menu = page.getByRole("button", { name: "Menu" });
  await expect(menu).toHaveAttribute("aria-expanded", "false");
  await menu.click();
  await expect(menu).toHaveAttribute("aria-expanded", "true");
  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Experience" }).click();
  await expect(page).toHaveURL(/\/experience$/);
  await expect(menu).toHaveAttribute("aria-expanded", "false");
});

test("keyboard focus is visible on nav links", async ({ page }, info) => {
  test.skip(info.project.name === "phone");
  await page.goto("/");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  const outline = await page.evaluate(() => getComputedStyle(document.activeElement!).outlineStyle);
  expect(outline).not.toBe("none");
});

test("sidebar shows the owner's name from the Resume file", async ({ page }, info) => {
  test.skip(info.project.name === "phone");
  await page.goto("/");
  await expect(page.getByRole("complementary").getByText("Nishanth Gandhe", { exact: true })).toBeVisible();
});
