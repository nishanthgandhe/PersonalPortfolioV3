// @vitest-environment node
import { expect, test } from "vitest";
import { chatReady, getServerEnv } from "@/lib/server/env";

test("chat is not ready without Supabase or a session secret", () => {
  expect(chatReady(getServerEnv({}))).toBe(false);
  expect(chatReady(getServerEnv({ SUPABASE_URL: "https://x.supabase.co", SUPABASE_SERVICE_ROLE_KEY: "k" }))).toBe(false);
  expect(chatReady(getServerEnv({ SUPABASE_URL: "https://x.supabase.co", SUPABASE_SERVICE_ROLE_KEY: "k", SESSION_SECRET: "s" }))).toBe(true);
});

test("LLM_ORDER is parsed, unknown names dropped, defaults kept", () => {
  const env = getServerEnv({ LLM_ORDER: "groq, nope ,gemini" });
  expect(env.llmOrder).toEqual(["groq", "gemini"]);
  expect(env.geminiModel).toBe("gemini-2.5-flash");
  expect(getServerEnv({}).llmOrder).toEqual(["gemini", "groq", "cloudflare"]);
});
