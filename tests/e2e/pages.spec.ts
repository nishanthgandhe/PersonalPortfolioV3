import { test, expect } from "./fixtures";

test("placeholder notes don't leak instructions", async ({ page }) => {
  await page.goto("/about");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("About me");
  await expect(page.getByRole("main").getByText(/write|template|placeholder/i)).toHaveCount(0);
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

const chart = (page: import("@playwright/test").Page) => page.getByRole("group", { name: "Career chart" });
const roles = (page: import("@playwright/test").Page) => page.getByRole("region", { name: "Roles" });
const details = (page: import("@playwright/test").Page) => page.getByRole("region", { name: "Role details" });

test("experience: nothing is selected on load", async ({ page }, info) => {
  await page.goto("/experience");
  await expect(page.locator('main [aria-pressed="true"]')).toHaveCount(0);
  if (info.project.name !== "phone") await expect(details(page).getByText("Pick a role on the chart or the list")).toBeVisible();
});

test("experience: the chart shows every role as a bar, work blue and leadership amber", async ({ page }) => {
  await page.goto("/experience");
  await expect(chart(page).getByRole("button")).toHaveCount(12);
  // Selected bars are solid: work in blue, leadership in amber.
  const solid = async (name: RegExp) => {
    const bar = chart(page).getByRole("button", { name });
    await bar.click();
    await expect(bar).toHaveAttribute("aria-pressed", "true");
    await page.waitForTimeout(350);
    return bar.evaluate((el) => getComputedStyle(el).backgroundColor);
  };
  expect(await solid(/^Capital One/)).toBe("rgb(47, 92, 240)");
  if (await page.getByRole("dialog").isVisible()) await page.keyboard.press("Escape");
  expect(await solid(/^Aggie Data Science Club/)).toBe("rgb(181, 118, 28)");
});

test("experience: rows list work newest first, then Leadership and research", async ({ page }) => {
  await page.goto("/experience");
  const rows = roles(page).getByRole("button");
  await expect(rows).toHaveCount(10);
  await expect(rows.first()).toContainText("Capital One");
  const lead = page.getByRole("region", { name: "Leadership and research" });
  await expect(lead.getByRole("heading", { name: "Leadership and research" })).toBeVisible();
  await expect(lead.getByRole("button")).toHaveCount(2);
  await expect(lead.getByRole("button").first()).toContainText("Aggie Data Science Club");
  await expect(lead.getByRole("button", { name: /AI Mastermind/ })).toHaveCount(0); // AI Mastermind is a job
});

test("experience: clicking a row opens the role, and its bar shows as selected", async ({ page }) => {
  await page.goto("/experience");
  await roles(page).getByRole("button", { name: /^State Farm/ }).click();
  await expect(page.getByRole("heading", { name: "State Farm", exact: true })).toBeVisible();
  await expect(page.getByText(/making it 400% faster/)).toBeVisible();
  await expect(chart(page).getByRole("button", { name: /^State Farm/ })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("main").getByText(/Plano|College Station|Remote\./)).toHaveCount(0);
});

test("experience: clicking a bar opens the same role", async ({ page }) => {
  await page.goto("/experience");
  await chart(page).getByRole("button", { name: /^Capital One/ }).click();
  await expect(page.getByRole("heading", { name: "Capital One", exact: true })).toBeVisible();
  await expect(page.getByText(/Apache Camel/)).toBeVisible();
});

test("experience: Ask about a role asks on Ask me", async ({ page }) => {
  await page.goto("/experience");
  await roles(page).getByRole("button", { name: /^State Farm/ }).click();
  const ask = page.getByRole("link", { name: "Ask NishanthLM about State Farm" });
  await expect(ask).toHaveAttribute("href", "/?q=What%20did%20Nishanth%20do%20at%20State%20Farm%3F");
  await ask.click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByText("What did Nishanth do at State Farm?")).toBeVisible();
});

test("experience: anchors from chat sources select the job", async ({ page }) => {
  await page.goto("/experience#capsher");
  await expect(page.getByRole("heading", { name: "Capsher Technology", exact: true })).toBeVisible();
  await expect(roles(page).getByRole("button", { name: /^Capsher Technology/ })).toHaveAttribute("aria-pressed", "true");
});

test("experience: a chat source link opens the job", async ({ page }) => {
  await page.route("/api/chat", (r) => r.fulfill({ status: 200, contentType: "application/x-ndjson",
    body: JSON.stringify({ type: "retrieval", sources: [{ id: "job:capital-one", title: "Software Engineering Intern, Capital One", href: "/experience#capital-one", passage: "mDL" }] }) + "\n"
      + JSON.stringify({ type: "token", text: "I built mDL sign-in." }) + "\n" + JSON.stringify({ type: "done" }) + "\n" }));
  await page.goto("/");
  await page.getByRole("button", { name: "What did Nishanth build at Capital One?" }).click();
  await page.getByRole("link", { name: "Software Engineering Intern, Capital One" }).click();
  await expect(page).toHaveURL(/\/experience#capital-one$/);
  await expect(page.getByRole("heading", { name: "Capital One", exact: true })).toBeVisible();
});

test("experience: on a phone a role opens in a bottom sheet that closes", async ({ page }, info) => {
  test.skip(info.project.name !== "phone");
  await page.goto("/experience");
  const row = roles(page).getByRole("button", { name: /^State Farm/ });
  const sheet = page.getByRole("dialog", { name: "State Farm" });
  await row.click();
  await expect(sheet).toBeVisible();
  await expect.poll(async () => { const b = (await sheet.boundingBox())!; return Math.round(b.y + b.height); }).toBe(page.viewportSize()!.height);
  for (let i = 0; i < 10; i++) {
    await page.keyboard.press("Tab");
    expect(await sheet.evaluate((el) => el.contains(document.activeElement))).toBe(true);
  }
  await sheet.getByRole("button", { name: "Close" }).click();
  await expect(sheet).toBeHidden();
  await expect(row).toBeFocused();
  await row.click();
  await expect(sheet).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(sheet).toBeHidden();
  await row.click();
  await expect(sheet).toBeVisible();
  await page.goBack();
  await expect(sheet).toBeHidden();
  await expect(page).toHaveURL(/\/experience$/);
});

test("About me: a short intro and quick facts, not the long bio", async ({ page }) => {
  await page.goto("/about");
  const main = page.getByRole("main");
  await expect(main.getByText(/^Howdy! I'm a senior studying Computer Science/)).toBeVisible();
  await expect(main.getByText(/Ultimately, I plan on pursuing an MBA/)).toHaveCount(0);
  await expect(main.getByText("Dallas area, Texas")).toBeVisible();
  await expect(main.getByText("May 2027", { exact: true })).toBeVisible();
  await expect(main.locator("figure").filter({ has: page.getByRole("img", { name: /Nishanth smiling/ }) })).toBeVisible();
});

test("About me: a sketch print for each interest, then classes and honors", async ({ page }) => {
  await page.goto("/about");
  const prints = page.getByRole("region", { name: "When I'm not coding" }).locator("figure");
  await expect(prints).toHaveCount(5);
  for (let i = 0; i < 5; i++) {
    await expect(prints.nth(i).locator("svg")).toHaveCount(1);
    await expect(prints.nth(i).locator("figcaption")).not.toBeEmpty();
  }
  const main = page.getByRole("main");
  await expect(main.getByText("Machine Learning", { exact: true })).toBeVisible();
  await expect(main.getByText("Cybersecurity Risk", { exact: true })).toBeVisible();
  await expect(page.getByRole("region", { name: "Honors" }).getByText("Dean's Honor Roll five times at Texas A&M")).toBeVisible();
  await expect(main.getByText(/random facts/i)).toHaveCount(0);
});

test("About me: the sketches draw in when scrolled to", async ({ page }) => {
  await page.goto("/about");
  const wall = page.locator("[data-prints]");
  await wall.scrollIntoViewIfNeeded();
  await expect(wall).toHaveAttribute("data-drawn", "true", { timeout: 3000 });
});

test("experience: the subtitle's first year comes from the roles, not a fixed number", async ({ page }) => {
  await page.goto("/experience");
  const firstTick = await page.getByRole("group", { name: "Career chart" }).locator("[data-year]").first().getAttribute("data-year");
  await expect(page.getByRole("main").getByText(new RegExp(`^${firstTick} – now`))).toBeVisible();
});
