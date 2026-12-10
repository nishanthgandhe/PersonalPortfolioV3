import { test, expect } from "./fixtures";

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

test("the active tab is underlined, and the mark slides to a newly chosen tab", async ({ page }, info) => {
  test.skip(info.project.name === "phone", "the sidebar is desktop-only");
  const fits = (tab: string) =>
    page.evaluate((label) => {
      const mark = document.querySelector("aside [data-tab-mark]")?.getBoundingClientRect();
      const link = [...document.querySelectorAll("aside nav a")].find((a) => a.textContent === label);
      const text = link?.querySelector("span")?.getBoundingClientRect();
      if (!mark || !text) return false;
      return (
        Math.abs(mark.left - text.left) < 1.5 &&
        Math.abs(mark.width - text.width) < 1.5 &&
        mark.top >= text.bottom && mark.top - text.bottom < 8 && mark.height <= 3
      );
    }, tab);
  await page.goto("/projects");
  await expect.poll(() => fits("Projects")).toBe(true);
  await page.locator("aside nav").getByRole("link", { name: "Experience" }).click();
  await expect(page).toHaveURL(/\/experience$/);
  await expect.poll(() => fits("Experience"), { timeout: 3000 }).toBe(true);
});

test("the page is warm paper and labels use the mono font", async ({ page }) => {
  await page.goto("/");
  expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe("rgb(245, 241, 232)");
  const hint = page.getByText("Questions I can't answer are sent to Nishanth");
  expect(await hint.evaluate((el) => getComputedStyle(el).fontFamily)).toMatch(/JetBrains Mono/);
});
