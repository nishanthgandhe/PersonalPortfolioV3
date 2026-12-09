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
  expect(env.geminiModel).toBe("gemini-3.5-flash-lite");
  expect(getServerEnv({}).llmOrder).toEqual(["tamu", "gemini", "groq", "cloudflare"]);
});

test("model defaults are ones the providers still serve (checked Dec 2026)", () => {
  const env = getServerEnv({});
  expect(env.geminiModel).toBe("gemini-3.5-flash-lite");
  expect(env.groqModel).toBe("openai/gpt-oss-20b");
  expect(env.cfModel).toBe("@cf/meta/llama-3.3-70b-instruct-fp8-fast");
});

test("TAMU AI settings: key, model and API address", () => {
  const env = getServerEnv({ TAMU_AI_API_KEY: " k " });
  expect(env.tamuKey).toBe("k");
  expect(env.tamuModel).toBe("protected.Claude-Opus-5");
  expect(env.tamuBaseUrl).toBe("https://chat-api.tamu.ai");
  expect(getServerEnv({ TAMU_AI_BASE_URL: "https://chat-api.example.edu/" }).tamuBaseUrl).toBe("https://chat-api.example.edu");
});
