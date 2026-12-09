import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: true,
  reporter: [["list"]],
  use: { baseURL: "http://localhost:3100" },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } },
    { name: "phone", use: { ...devices["Desktop Chrome"], viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } },
  ],
  webServer: {
    command: "npm run build && npm run start -- -p 3100",
    url: "http://localhost:3100",
    reuseExistingServer: !process.env.CI,
    timeout: 240_000,
    // Cloudflare's always-pass test site key; tests stub the Turnstile script and /api/session.
    // Placeholder Discord and Supabase settings turn the ask-the-owner loop's UI on; the chat API is mocked.
    env: {
      NEXT_PUBLIC_TURNSTILE_SITE_KEY: "1x00000000000000000000AA",
      SUPABASE_URL: "https://placeholder.supabase.co",
      SUPABASE_SERVICE_ROLE_KEY: "placeholder",
      DISCORD_APP_ID: "1",
      DISCORD_PUBLIC_KEY: "0".repeat(64),
      DISCORD_BOT_TOKEN: "placeholder",
      DISCORD_OWNER_ID: "1",
    },
  },
});
