import { test as base, expect, type Page } from "@playwright/test";

/** A stand-in for Cloudflare's Turnstile script: renders nothing and passes straight away. */
export const TURNSTILE_STUB = `window.turnstile = {
  render: function (el, o) { window.__ts = o; return "w1"; },
  execute: function () { setTimeout(function () { window.__ts.callback("ts-ok"); }, 10); },
  reset: function () {}, remove: function () {}
};`;

export async function stubSession(page: Page, token = "sess-1") {
  await page.route("https://challenges.cloudflare.com/turnstile/**", (r) =>
    r.fulfill({ status: 200, contentType: "application/javascript", body: TURNSTILE_STUB }));
  await page.route("/api/session", (r) =>
    r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ token, expiresAt: Date.now() + 3600e3 }) }));
}

/**
 * Most tests are about the site itself: they start as if the opening intro was already seen this visit,
 * and with the bot check (Turnstile and the session endpoint) stubbed to pass.
 */
export const test = base.extend({
  page: async ({ page }, provide) => {
    await page.addInitScript(() => {
      try {
        sessionStorage.setItem("ng-intro", "1");
      } catch {}
    });
    await stubSession(page);
    await provide(page);
  },
});

export { expect };
