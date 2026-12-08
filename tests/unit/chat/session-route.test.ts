// @vitest-environment node
import { expect, test, vi } from "vitest";
import { handleSession } from "@/lib/chat/session-route";
import { verifySession } from "@/lib/guard/session";
import { getServerEnv } from "@/lib/server/env";

const UA = "Mozilla/5.0 (Macintosh) AppleWebKit/537.36 Chrome/131 Safari/537.36";
const env = getServerEnv({ SESSION_SECRET: "s", SUPABASE_URL: "https://x", SUPABASE_SERVICE_ROLE_KEY: "k", TURNSTILE_SECRET_KEY: "t" });
const req = (ua = UA) => new Request("http://localhost/api/session", {
  method: "POST", headers: { "user-agent": ua, "content-type": "application/json", "x-forwarded-for": "9.9.9.9" }, body: JSON.stringify({ token: "ts-ok" }),
});
const base = { env, store: { bumpUsage: vi.fn(async () => true) }, verify: vi.fn(async () => true), now: () => 1_000 };

test("a failed Turnstile check is refused", async () => {
  expect((await handleSession(req(), { ...base, verify: async () => false })).status).toBe(403);
});

test("a non-browser client is refused before Turnstile is asked", async () => {
  const verify = vi.fn(async () => true);
  expect((await handleSession(req("python-requests/2"), { ...base, verify })).status).toBe(403);
  expect(verify).not.toHaveBeenCalled();
});

test("a passed check returns a token the chat accepts", async () => {
  const res = await handleSession(req(), base);
  expect(res.status).toBe(200);
  const { token, expiresAt } = (await res.json()) as { token: string; expiresAt: number };
  expect(expiresAt).toBeGreaterThan(1_000);
  expect(verifySession(token, "s", 2_000)).not.toBeNull();
});

test("too many sessions from one address are refused", async () => {
  expect((await handleSession(req(), { ...base, store: { bumpUsage: async () => false } })).status).toBe(429);
});

test("without configuration there are no sessions", async () => {
  expect((await handleSession(req(), { ...base, store: null })).status).toBe(503);
});
