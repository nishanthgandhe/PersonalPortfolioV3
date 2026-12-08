// @vitest-environment node
import { afterEach, expect, test, vi } from "vitest";
import { verifyTurnstile } from "@/lib/guard/turnstile";

afterEach(() => vi.restoreAllMocks());

test("posts the secret, token and IP, and trusts only success: true", async () => {
  const f = vi.spyOn(globalThis, "fetch").mockResolvedValue(Response.json({ success: true }));
  expect(await verifyTurnstile("tok", "sec", "1.2.3.4")).toBe(true);
  const [url, init] = f.mock.calls[0] as [string, RequestInit];
  expect(url).toBe("https://challenges.cloudflare.com/turnstile/v0/siteverify");
  const form = init.body as URLSearchParams;
  expect(form.get("secret")).toBe("sec");
  expect(form.get("response")).toBe("tok");
  expect(form.get("remoteip")).toBe("1.2.3.4");
});

test("success: false or a network error means no", async () => {
  vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(Response.json({ success: false }));
  expect(await verifyTurnstile("tok", "sec")).toBe(false);
  vi.spyOn(globalThis, "fetch").mockRejectedValueOnce(new Error("offline"));
  expect(await verifyTurnstile("tok", "sec")).toBe(false);
  expect(await verifyTurnstile("", "sec")).toBe(false);
});
