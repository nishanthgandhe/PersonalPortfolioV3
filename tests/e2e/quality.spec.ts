import AxeBuilder from "@axe-core/playwright";
import { test, expect } from "./fixtures";
import { ndjson } from "./helpers";

// Mobile emulation widens innerWidth to fit overflowing content, so compare against clientWidth.
const noHorizontalScroll = (page: import("@playwright/test").Page) =>
  page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);

for (const path of ["/", "/projects", "/projects/heimdall", "/experience", "/about"]) {
  test(`no a11y violations and no horizontal scroll: ${path}`, async ({ page }) => {
    await page.goto(path);
    await page.waitForTimeout(1200); // let entrance animations settle before measuring contrast
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
    expect(await noHorizontalScroll(page)).toBe(true);
  });
}

test("long words and long answers wrap on phone", async ({ page }, info) => {
  test.skip(info.project.name !== "phone");
  await page.route("/api/chat", (r) => r.fulfill({ status: 200, contentType: "application/x-ndjson",
    body: ndjson({ type: "token", text: `${"Supercalifragilistic".repeat(8)} and a very long answer ${"word ".repeat(300)}` }, { type: "done" }) }));
  await page.goto("/");
  await page.getByRole("button", { name: "What does Nishanth do for fun?" }).click();
  await expect(page.getByText(/very long answer/)).toBeVisible();
  expect(await noHorizontalScroll(page)).toBe(true);
});

test("a long project title and question wrap on phone", async ({ page }, info) => {
  test.skip(info.project.name !== "phone");
  await page.goto("/");
  const long = "Whatabout" + "averyveryverylongword".repeat(6) + "?";
  await page.getByRole("textbox", { name: /^Ask NishanthLM about/ }).fill(long);
  await page.keyboard.press("Enter");
  await expect(page.getByText(long)).toBeVisible();
  expect(await noHorizontalScroll(page)).toBe(true);
});

test("long project titles, summaries and source titles wrap on phone", async ({ page }, info) => {
  test.skip(info.project.name !== "phone");
  const long = "Averyveryverylongprojectnamewithnobreaks".repeat(3);
  await page.goto("/projects");
  await page.evaluate((t) => {
    const card = document.querySelector('main [aria-label="Projects"] a')!;
    card.querySelector("h2")!.textContent = t;
    card.querySelector("p")!.textContent = t + " " + t;
  }, long);
  expect(await noHorizontalScroll(page)).toBe(true);
  await page.goto("/projects/heimdall");
  await page.evaluate((t) => {
    const dlg = document.querySelector('[role="dialog"]')!;
    dlg.querySelector("h2")!.textContent = t;
    dlg.querySelector("b")!.textContent = t;
  }, long);
  expect(await noHorizontalScroll(page)).toBe(true);
  expect(await page.getByRole("dialog").evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  await page.route("/api/chat", (r) => r.fulfill({ status: 200, contentType: "application/x-ndjson",
    body: ndjson({ type: "retrieval", sources: [{ id: "a", title: long, href: "/projects/heimdall", passage: long }] },
      { type: "token", text: "ok" }, { type: "done" }) }));
  await page.goto("/");
  await page.getByRole("button", { name: "How does Heimdall work?" }).click();
  await expect(page.getByRole("link", { name: long })).toBeVisible();
  expect(await noHorizontalScroll(page)).toBe(true);
});

test.describe("without JavaScript on a phone", () => {
  test.use({ javaScriptEnabled: false });
  test("the tabs are still reachable", async ({ page }, info) => {
    test.skip(info.project.name !== "phone");
    await page.goto("/");
    await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Experience" }).click();
    await expect(page).toHaveURL(/\/experience$/);
  });
});

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });
  test("project, experience and about text is readable", async ({ page }) => {
    await page.goto("/projects");
    // Cards show their drawings fully drawn without JavaScript.
    const stroke = page.getByRole("list", { name: "Projects" }).locator(".ln").first();
    expect(await stroke.evaluate((e) => getComputedStyle(e).visibility)).toBe("visible");
    // A project's own address renders its whole write-up server-side.
    await page.goto("/projects/heimdall");
    await expect(page.getByRole("dialog", { name: "Heimdall" }).getByText(/hash-chained audit log/i).first()).toBeVisible();
    await page.goto("/projects/cryptopipeline");
    await expect(page.getByText("one day in the pipeline").first()).toBeVisible();
    await page.goto("/about");
    await expect(page.getByText(/^Howdy! I'm a senior/)).toBeVisible();
    await expect(page.locator("[data-prints] figcaption")).toHaveCount(5);
    await expect(page.getByRole("region", { name: "Honors" }).locator("li")).toHaveCount(5);
    expect(await page.locator("[data-prints] path").first().evaluate((e) => getComputedStyle(e).strokeDashoffset)).toBe("0px");
    await page.goto("/experience");
    // Without JavaScript every role's details are listed in order, so nothing needs a click.
    await expect(page.getByText(/Spring Boot/).first()).toBeVisible();
    await expect(page.getByText(/400% faster/).first()).toBeVisible();
    await page.goto("/about");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByRole("img", { name: /Nishanth smiling/ })).toBeVisible();
  });
});

test.describe("reduced motion", () => {
  test.use({ reducedMotion: "reduce" });

  test("About sketches are marked drawn right away, without waiting to be scrolled to", async ({ page }) => {
    await page.goto("/about");
    await expect(page.locator("[data-prints]")).toHaveAttribute("data-drawn", "true");
  });
  test("diagram is fully drawn immediately", async ({ page }) => {
    await page.goto("/projects/heimdall");
    await expect(page.locator("[data-drawn='true']").first()).toBeVisible();
  });
  test("card diagrams and About sketches are fully drawn immediately", async ({ page }) => {
    await page.goto("/projects");
    const stroke = page.getByRole("list", { name: "Projects" }).locator(".ln").first();
    expect(await stroke.evaluate((e) => getComputedStyle(e).strokeDasharray)).toBe("none");
    await page.goto("/about");
    const sketch = page.locator("[data-prints] path").first();
    expect(await sketch.evaluate((e) => getComputedStyle(e).strokeDashoffset)).toBe("0px");
  });
});

test("every page fits at laptop and big-monitor widths", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop");
  for (const width of [1440, 2560]) {
    await page.setViewportSize({ width, height: width === 2560 ? 1440 : 900 });
    for (const path of ["/", "/projects", "/projects/heimdall", "/experience", "/about"]) {
      await page.goto(path);
      expect(await noHorizontalScroll(page), `${path} at ${width}`).toBe(true);
    }
  }
  await page.goto("/projects");
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).fontSize)).toBe("17px");
  const grid = (await page.getByRole("list", { name: "Projects" }).boundingBox())!;
  expect(grid.width).toBeLessThanOrEqual(1320);
});

test("long text wraps in cards, the panel and the sheet on phone", async ({ page }, info) => {
  test.skip(info.project.name !== "phone");
  const long = "Averyveryverylongwordwithnobreaks".repeat(3).slice(0, 90);
  await page.goto("/projects/heimdall");
  await page.evaluate((t) => {
    const card = document.querySelector('main [aria-label="Projects"] a')!;
    card.querySelector("h2")!.textContent = t;
    card.querySelector("p")!.textContent = t;
    const dlg = document.querySelector('[role="dialog"]')!;
    dlg.querySelector("h2")!.textContent = t;
    dlg.querySelectorAll("p")[1]!.textContent = t;
  }, long);
  expect(await noHorizontalScroll(page)).toBe(true);
  expect(await page.getByRole("dialog").evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  // The card clips its overflow, so check the title itself fits rather than relying on page scroll.
  await page.keyboard.press("Escape");
  expect(await page.evaluate(() => { const h = document.querySelector('main [aria-label="Projects"] a h2') as HTMLElement;
    const card = h.closest("a")!.getBoundingClientRect(); return h.scrollWidth <= h.clientWidth && h.getBoundingClientRect().right <= card.right; })).toBe(true);
  await page.goto("/experience");
  // A long unbroken company name in the list wraps instead of pushing the page sideways.
  await page.getByRole("region", { name: "Roles" }).getByRole("button", { name: /^State Farm/ })
    .evaluate((el, t) => { el.querySelector("b")!.textContent = t; }, long);
  expect(await noHorizontalScroll(page)).toBe(true);
  await page.getByRole("region", { name: "Roles" }).getByRole("button", { name: new RegExp("^" + long.slice(0, 20)) }).click();
  const sheet = page.getByRole("dialog");
  await expect(sheet).toBeVisible();
  await sheet.evaluate((el, t) => { el.querySelector("article[data-selected] h2")!.textContent = t; }, long);
  expect(await noHorizontalScroll(page)).toBe(true);
  expect(await sheet.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
});

test("chart labels stay inside the chart on a phone", async ({ page }, info) => {
  test.skip(info.project.name !== "phone");
  await page.goto("/experience");
  const outside = await page.evaluate(() => {
    const chart = document.querySelector('[aria-label="Career chart"]')!.getBoundingClientRect();
    return Array.from(document.querySelectorAll('[aria-label="Career chart"] button span'))
      .map((s) => ({ t: s.textContent, r: s.getBoundingClientRect() }))
      .filter(({ r }) => r.left < chart.left + 1 || r.right > chart.right - 1)
      .map(({ t }) => t);
  });
  expect(outside).toEqual([]);
});

test("820 px (iPad portrait) is a phone layout everywhere; 821 px shows the sidebar", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop");
  await page.setViewportSize({ width: 820, height: 1180 });
  await page.goto("/experience");
  await expect(page.getByRole("button", { name: "Menu" })).toBeVisible();
  await page.getByRole("region", { name: "Roles" }).getByRole("button", { name: /^State Farm/ }).click();
  await expect(page.getByRole("dialog", { name: "State Farm" })).toBeVisible();
  await page.setViewportSize({ width: 821, height: 1180 });
  await page.goto("/experience");
  await expect(page.getByRole("button", { name: "Menu" })).toBeHidden();
  await expect(page.getByRole("navigation").getByRole("link", { name: "Experience" })).toBeVisible();
});

test("a chosen role is always readable: side panel when there's room, bottom sheet when not", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop");
  for (const width of [821, 900, 1080, 1081, 1200, 1440]) {
    await page.setViewportSize({ width, height: 1000 });
    await page.goto("/experience");
    await page.getByRole("region", { name: "Roles" }).getByRole("button", { name: /^State Farm/ }).click();
    const h = page.locator("article[data-selected] h2");
    await expect(h).toBeVisible();
    expect((await h.boundingBox())!.width, `heading width at ${width}`).toBeGreaterThan(280);
    expect(await page.getByRole("dialog").count(), `sheet at ${width}`).toBe(width <= 1080 ? 1 : 0);
  }
});
