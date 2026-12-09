import type { Page } from "@playwright/test";

/** Clicks a main tab, opening the phone menu first when the sidebar is hidden. */
export async function goTab(page: Page, name: string) {
  const menu = page.getByRole("button", { name: "Menu" });
  if (await menu.isVisible()) {
    if ((await menu.getAttribute("aria-expanded")) !== "true") await menu.click();
  }
  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name, exact: true }).click();
}

export const ndjson = (...events: object[]) => events.map((e) => JSON.stringify(e)).join("\n") + "\n";

/** Clicks "New chat", opening the phone menu first when the sidebar is hidden. */
export async function newChat(page: Page) {
  const menu = page.getByRole("button", { name: "Menu" });
  if (await menu.isVisible()) {
    if ((await menu.getAttribute("aria-expanded")) !== "true") await menu.click();
  }
  await page.getByRole("button", { name: "New chat" }).filter({ visible: true }).click();
}
