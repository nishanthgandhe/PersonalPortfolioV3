import { test, expect } from "./fixtures";

test("sidebar lists tabs in order and marks the active one", async ({ page }, info) => {
  test.skip(info.project.name === "phone");
  await page.goto("/projects");
  const nav = page.getByRole("navigation", { name: "Main" });
  await expect(nav.getByRole("link")).toHaveText(["Ask me", "Projects", "Experience", "About me", "Resume"]);
  await expect(nav.getByRole("link", { name: "Projects" })).toHaveAttribute("aria-current", "page");
  await expect(nav.getByRole("link", { name: "Ask me" })).not.toHaveAttribute("aria-current", "page");
});

test("sidebar shows GitHub, LinkedIn and Email as named icons", async ({ page }, info) => {
  test.skip(info.project.name === "phone");
  await page.goto("/");
  const side = page.getByRole("complementary");
  await expect(side.getByRole("link", { name: "GitHub" })).toHaveAttribute("href", "https://github.com/nishanthgandhe");
  await expect(side.getByRole("link", { name: "LinkedIn" })).toHaveAttribute("href", /linkedin\.com/);
  await expect(side.getByRole("link", { name: "Email" })).toHaveAttribute("href", /^mailto:/);
  for (const name of ["GitHub", "LinkedIn", "Email"]) {
    const link = side.getByRole("link", { name });
    await expect(link.locator("svg")).toHaveCount(1);
    expect((await link.innerText()).trim()).toBe("");
  }
});

test("Resume downloads the PDF and is never the active tab", async ({ page }, info) => {
  test.skip(info.project.name === "phone");
  for (const path of ["/", "/projects", "/about"]) {
    await page.goto(path);
    const resume = page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Resume" });
    await expect(resume).toHaveAttribute("href", "/resume.pdf");
    await expect(resume).toHaveAttribute("download", /.*/);
    await expect(resume).not.toHaveAttribute("aria-current", "page");
  }
});

test("old Resume and Contact addresses redirect", async ({ request }) => {
  const r = await request.get("/resume", { maxRedirects: 0 });
  expect(r.status()).toBe(308);
  expect(r.headers()["location"]).toMatch(/\/resume\.pdf$/);
  const c = await request.get("/contact", { maxRedirects: 0 });
  expect(c.status()).toBe(308);
  expect(c.headers()["location"]).toMatch(/^(https?:\/\/[^/]+)?\/$/);
});

test("phone menu opens and navigates", async ({ page }, info) => {
  test.skip(info.project.name !== "phone");
  await page.goto("/");
  const menu = page.getByRole("button", { name: "Menu" });
  await expect(menu).toHaveAttribute("aria-expanded", "false");
  await menu.click();
  await expect(menu).toHaveAttribute("aria-expanded", "true");
  const nav = page.getByRole("navigation", { name: "Main" });
  await expect(nav.getByRole("link", { name: "Resume" })).toHaveAttribute("href", "/resume.pdf");
  for (const name of ["GitHub", "LinkedIn", "Email"]) await expect(nav.getByRole("link", { name })).toBeVisible();
  await nav.getByRole("link", { name: "Experience" }).click();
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

test("the tab icon, home-screen icon and link preview are the blueprint NG", async ({ page, request }) => {
  await page.goto("/");
  const icon = await page.locator('link[rel="icon"][type="image/svg+xml"]').getAttribute("href");
  expect(icon).toMatch(/^\/icon\.svg/);
  const svg = await (await request.get(icon!)).text();
  expect(svg).toContain("#1e3a6b");
  const apple = await page.locator('link[rel="apple-touch-icon"]').getAttribute("href");
  expect((await request.get(apple!)).headers()["content-type"]).toBe("image/png");
  const og = await page.locator('meta[property="og:image"]').getAttribute("content");
  expect(og).toMatch(/^https:\/\/www\.nishanthgandhe\.live\/opengraph-image\.png/);
  expect(await page.locator('meta[property="og:image:width"]').getAttribute("content")).toBe("1200");
  expect(await page.locator('meta[property="og:image:alt"]').getAttribute("content")).toMatch(/Nishanth Gandhe/);
  expect(await page.locator('meta[name="twitter:card"]').getAttribute("content")).toBe("summary_large_image");
  const png = await request.get(new URL(og!).pathname);
  expect(png.headers()["content-type"]).toBe("image/png");
  // The old Next.js default icon is gone.
  const fav = await request.get("/favicon.ico");
  expect(fav.ok()).toBe(true);
  expect((await fav.body()).length).not.toBe(15086); // size of the create-next-app default
});
