import { test, expect } from "./fixtures";

test("experience lists Capital One first, closed until clicked", async ({ page }) => {
  await page.goto("/experience");
  await expect(page.locator("main article[id]").first()).toHaveAttribute("id", "capital-one");
  await expect(page.locator("main article[id]")).toHaveCount(12);
  const bullet = page.locator("#capital-one li").filter({ hasText: /Spring Boot/ });
  await expect(bullet).toBeHidden();
  await page.getByText("Capital One", { exact: true }).click();
  await expect(bullet).toBeVisible();
  await page.getByText("Capital One", { exact: true }).click();
  await expect(bullet).toBeHidden();
});

test("each job shows its role, dates and one-line summary while closed", async ({ page }) => {
  await page.goto("/experience");
  const job = page.locator("#state-farm");
  await expect(job.getByText("Software Engineering Intern")).toBeVisible();
  await expect(job.getByText(/May 2025/)).toBeVisible();
  await expect(job.getByText(/feature flag system 400% faster/)).toBeVisible();
});

test("experience anchors from chat sources open and land on the job", async ({ page }) => {
  await page.goto("/experience#state-farm");
  await expect(page.locator("#state-farm")).toBeInViewport();
  await expect(page.locator("#state-farm details")).toHaveAttribute("open", "");
  await expect(page.getByText(/Electron, React, Python and C/)).toBeVisible();
});

test("a chat source link opens the job on Experience", async ({ page }) => {
  await page.route("/api/chat", (r) => r.fulfill({ status: 200, contentType: "application/x-ndjson",
    body: JSON.stringify({ type: "retrieval", sources: [{ id: "job:capital-one", title: "Software Engineering Intern, Capital One", href: "/experience#capital-one", passage: "mDL" }] }) + "\n"
      + JSON.stringify({ type: "token", text: "I built mDL sign-in." }) + "\n" + JSON.stringify({ type: "done" }) + "\n" }));
  await page.goto("/");
  await page.getByRole("button", { name: "What did you build at Capital One?" }).click();
  await page.getByRole("link", { name: "Software Engineering Intern, Capital One" }).click();
  await expect(page).toHaveURL(/\/experience#capital-one$/);
  await expect(page.locator("#capital-one details")).toHaveAttribute("open", "");
});

test("Resume offers a download and is laid out in Resume sections", async ({ page }) => {
  await page.goto("/resume");
  const main = page.getByRole("main");
  await expect(main.getByRole("link", { name: /download/i })).toHaveAttribute("href", "/resume.pdf");
  await expect(main.getByRole("heading", { level: 2 })).toHaveText(["Education", "Experience", "Projects", "Skills", "Certifications", "Activities"]);
  await expect(main.getByText("Texas A&M University")).toBeVisible();
  await expect(main.getByText(/3\.96/)).toBeVisible();
});

test("Resume experience and projects come from the same content as the other pages", async ({ page }) => {
  await page.goto("/resume");
  const main = page.getByRole("main");
  await expect(main.locator("[data-resume-job]")).toHaveCount(6);
  await expect(main.locator("[data-resume-job]").first()).toContainText("Capital One");
  await expect(main.locator("[data-resume-job]").first()).toContainText("Jun 2026 – Aug 2026");
  await expect(main.getByRole("link", { name: "CryptoPipeline" })).toHaveAttribute("href", "/projects/cryptopipeline");
  await expect(main.getByText("Languages")).toBeVisible();
});

test("placeholder notes don't leak instructions", async ({ page }) => {
  await page.goto("/about");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("About me");
  await expect(page.getByRole("main").getByText(/write|template|placeholder/i)).toHaveCount(0);
});

test("contact lists email, LinkedIn and GitHub from the Resume file", async ({ page }) => {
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

test("experience entries open to bullets only: no diagrams, no locations", async ({ page }) => {
  await page.goto("/experience");
  await page.getByText("Capital One", { exact: true }).click();
  await expect(page.locator("#capital-one li").first()).toBeVisible();
  await expect(page.locator("main figure")).toHaveCount(0);
  await expect(page.getByRole("main").getByText(/Plano|College Station|Remote\./)).toHaveCount(0);
});

test("About me shows the owner's bio", async ({ page }) => {
  await page.goto("/about");
  await expect(page.getByRole("main").getByText(/Engineering Honors Program/)).toBeVisible();
});

test("About me has the portrait, classes and interests, and no random facts", async ({ page }) => {
  await page.goto("/about");
  const main = page.getByRole("main");
  await expect(main.getByRole("img", { name: /Nishanth smiling/ })).toBeVisible();
  await expect(main.locator("img")).toHaveCount(1);
  await expect(main.getByRole("heading", { level: 2 })).toHaveText(["Background", "Interests", "Classes"]);
  await expect(main.getByText("Software Security")).toBeVisible();
  await expect(main.getByText(/pickleball/i)).toBeVisible();
  await expect(main.getByText(/Random facts/i)).toHaveCount(0);
  for (const img of await main.locator("img").all()) {
    expect(await img.evaluate((e: HTMLImageElement) => e.complete && e.naturalWidth > 0)).toBe(true);
  }
});

test("a linked job flashes a highlight, then settles back to the page", async ({ page }) => {
  await page.goto("/experience#capital-one");
  await page.waitForTimeout(3200);
  const bg = await page.locator("#capital-one").evaluate((el) => getComputedStyle(el).backgroundImage);
  expect(bg).toBe("none");
});

test("leadership and research roles sit under their own heading, after the jobs", async ({ page }) => {
  await page.goto("/experience");
  const section = page.getByRole("region", { name: "Leadership and research" });
  await expect(section.getByRole("heading", { level: 2, name: "Leadership and research" })).toBeVisible();
  await expect(section.locator("article[id]")).toHaveCount(2);
  await expect(section.locator("article[id]").first()).toHaveAttribute("id", "aggie-data-science-club");
  await expect(page.locator("main article[id]").last()).toHaveAttribute("id", "live-labs");
  await expect(section.locator("#ai-mastermind")).toHaveCount(0); // AI Mastermind is a job
  await section.getByText("Live Labs Research Team").click();
  await expect(section.getByText(/instructional game prototypes in Python and C#/)).toBeVisible();
});
