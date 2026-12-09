// @vitest-environment node
import { expect, test } from "vitest";
import { hashKey, LIMITS, screen } from "@/lib/guard/screen";

const UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/537.36 Chrome/131 Safari/537.36";
const headers = (h: Record<string, string> = {}) => new Headers({ "user-agent": UA, "x-forwarded-for": "9.9.9.9, 10.0.0.1", ...h });
const body = (o: unknown) => JSON.stringify(o);
const ask = (content: string) => body({ messages: [{ role: "user", content }], sessionToken: "t", hp: "" });

test("a normal browser request passes, trimmed, with the client IP", () => {
  const r = screen(headers(), ask("  How does Heimdall work?  "));
  expect(r.ok).toBe(true);
  if (r.ok) {
    expect(r.ip).toBe("9.9.9.9");
    expect(r.body.messages.at(-1)?.content).toBe("How does Heimdall work?");
  }
});

test.each([
  ["a curl user agent", headers({ "user-agent": "curl/8.4.0" }), ask("hi"), 403],
  ["an empty user agent", headers({ "user-agent": "" }), ask("hi"), 403],
  ["a filled honeypot", headers(), body({ messages: [{ role: "user", content: "hi" }], hp: "http://spam" }), 403],
  ["a whitespace-only message", headers(), ask("   \n  "), 400],
  ["an oversized emoji message", headers(), ask("😀".repeat(260)), 400],
  ["13 messages", headers(), body({ messages: Array.from({ length: 13 }, () => ({ role: "user", content: "q" })) }), 400],
  ["an assistant turn last", headers(), body({ messages: [{ role: "user", content: "q" }, { role: "assistant", content: "a" }] }), 400],
  ["a body that isn't JSON", headers(), "{not json", 400],
  ["a 17 KB body", headers(), "x".repeat(17 * 1024), 413],
])("rejects %s", (_name, h, raw, status) => {
  const r = screen(h, raw);
  expect(r.ok).toBe(false);
  if (!r.ok) expect(r.status).toBe(status);
});

test("keys are short, stable HMAC hashes that don't contain the input", () => {
  const k = hashKey("9.9.9.9", "s");
  expect(k).toMatch(/^[0-9a-f]{32}$/);
  expect(hashKey("9.9.9.9", "s")).toBe(k);
  expect(hashKey("9.9.9.9", "other")).not.toBe(k);
  expect(LIMITS).toEqual({ sessionPerHour: 20, ipPerHour: 40, sessionsPerIpPerHour: 10, llmPerDay: 300, duplicateWindowSec: 15 });
});

test("a long earlier answer in the history is accepted (follow-ups after long answers)", () => {
  const raw = body({ messages: [{ role: "user", content: "How does Heimdall work?" }, { role: "assistant", content: "a".repeat(1200) }, { role: "user", content: "what stack?" }], hp: "" });
  expect(screen(headers(), raw).ok).toBe(true);
  expect(screen(headers(), body({ messages: [{ role: "user", content: "a".repeat(501) }] })).ok).toBe(false);
});

test("real phones whose model names contain 'bot' get through; crawlers don't", () => {
  const cubot = "Mozilla/5.0 (Linux; Android 12; CUBOT_X30 Build/SP1A) AppleWebKit/537.36 Chrome/131 Mobile Safari/537.36";
  expect(screen(headers({ "user-agent": cubot }), ask("hi")).ok).toBe(true);
  for (const ua of ["Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)", "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; GPTBot/1.2)"]) {
    expect(screen(headers({ "user-agent": ua }), ask("hi")).ok).toBe(false);
  }
});
