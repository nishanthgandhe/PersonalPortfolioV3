import { test as base, expect } from "@playwright/test";

/** Most tests are about the site itself, so they start as if the opening intro was already seen this visit. */
export const test = base.extend({
  page: async ({ page }, provide) => {
    await page.addInitScript(() => {
      try {
        sessionStorage.setItem("ng-intro", "1");
      } catch {}
    });
    await provide(page);
  },
});

export { expect };
