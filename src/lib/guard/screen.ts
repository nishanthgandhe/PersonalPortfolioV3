import { createHmac } from "node:crypto";
import { z } from "zod";
import { HISTORY_TURNS, MAX_HISTORY_REPLY_LENGTH, MAX_QUESTION_LENGTH, type ChatRequest } from "@/lib/chat/protocol";

/** Sized for a personal site with a handful of visitors: generous for people, stingy for scripts. */
export const LIMITS = { sessionPerHour: 20, ipPerHour: 40, sessionsPerIpPerHour: 10, llmPerDay: 300, duplicateWindowSec: 15 };

const MAX_BODY_BYTES = 16 * 1024;
// "bot" only as its own word or a crawler's "SomethingBot/1.0", so phones like CUBOT_X30 aren't caught.
const NON_BROWSER = /curl|wget|python|httpclient|okhttp|go-http|java\/|libwww|scrapy|\bbot\b|bot\/|spider|crawl/i;

// Lengths use the chat box's unit (UTF-16 length): zod's .max() counts code points instead.
const text = (max: number) => z.string().trim().min(1).refine((s) => s.length <= max, "too long");
const turn = z.discriminatedUnion("role", [
  z.object({ role: z.literal("user"), content: text(MAX_QUESTION_LENGTH) }),
  z.object({ role: z.literal("assistant"), content: text(MAX_HISTORY_REPLY_LENGTH) }),
]);

export const chatRequestSchema = z.object({
  messages: z.array(turn).min(1).max(HISTORY_TURNS * 2)
    .refine((m) => m.at(-1)?.role === "user", "the last message must be the visitor's"),
  sessionToken: z.string().max(512).optional(),
  hp: z.string().max(512).optional(),
});

export type Screened = { ok: true; ip: string; body: ChatRequest } | { ok: false; status: 400 | 403 | 413 };

export function clientIp(headers: Headers): string {
  return headers.get("x-forwarded-for")?.split(",")[0]?.trim() || headers.get("x-real-ip")?.trim() || "unknown";
}

export function isBrowser(headers: Headers): boolean {
  const ua = headers.get("user-agent")?.trim() ?? "";
  return ua !== "" && !NON_BROWSER.test(ua);
}

/** Cheap checks before any real work: size, user agent, honeypot, shape. */
export function screen(headers: Headers, rawBody: string): Screened {
  if (new TextEncoder().encode(rawBody).length > MAX_BODY_BYTES) return { ok: false, status: 413 };
  if (!isBrowser(headers)) return { ok: false, status: 403 };
  let json: unknown;
  try {
    json = JSON.parse(rawBody);
  } catch {
    return { ok: false, status: 400 };
  }
  const hp = (json as { hp?: unknown } | null)?.hp;
  if (typeof hp === "string" && hp.trim() !== "") return { ok: false, status: 403 };
  const parsed = chatRequestSchema.safeParse(json);
  if (!parsed.success) return { ok: false, status: 400 };
  return { ok: true, ip: clientIp(headers), body: parsed.data };
}

/** Rate-limit keys: an HMAC, so the database never holds raw IPs or questions. */
export function hashKey(value: string, secret: string): string {
  return createHmac("sha256", secret).update(value).digest("hex").slice(0, 32);
}
