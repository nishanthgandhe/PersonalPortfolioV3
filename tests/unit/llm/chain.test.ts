// @vitest-environment node
import { afterEach, expect, test, vi } from "vitest";
import { streamWithFallback } from "@/lib/llm/chain";
import { ProviderError, type Provider } from "@/lib/llm/providers";

const prompt = { system: "S", user: "U" };
const opts = () => ({ signal: new AbortController().signal });
async function collect(it: AsyncIterable<string>) { let s = ""; for await (const t of it) s += t; return s; }

const ok = (name: string, parts: string[]): Provider => ({ name, async *stream() { for (const p of parts) yield p; } });
const failing = (name: string): Provider => ({ name, async *stream() { throw new ProviderError(`${name} 429`); } });

afterEach(() => vi.useRealTimers());

test("falls through a failing provider to the next", async () => {
  const r = await streamWithFallback([failing("a"), ok("b", ["Hi", "!"])], prompt, opts());
  expect(r?.provider).toBe("b");
  expect(await collect(r!.tokens)).toBe("Hi!");
});

test("a provider silent past firstTokenMs is abandoned for the next", async () => {
  vi.useFakeTimers();
  const silent: Provider = { name: "slow", stream: async function* (_p, signal) { await new Promise((_, rej) => signal.addEventListener("abort", () => rej(new Error("aborted")))); } };
  const pending = streamWithFallback([silent, ok("fast", ["yo"])], prompt, { ...opts(), firstTokenMs: 1000 });
  await vi.advanceTimersByTimeAsync(1001);
  const r = await pending;
  expect(r?.provider).toBe("fast");
  expect(await collect(r!.tokens)).toBe("yo");
});

test("empty stream falls through", async () => {
  const r = await streamWithFallback([ok("empty", []), ok("blank", ["", "  "]), ok("real", ["text"])], prompt, opts());
  expect(r?.provider).toBe("real");
});

test("all providers failing returns null", async () => {
  expect(await streamWithFallback([failing("a"), failing("b")], prompt, opts())).toBeNull();
  expect(await streamWithFallback([], prompt, opts())).toBeNull();
});

test("a failure after text has started ends the stream without switching providers", async () => {
  const flaky: Provider = { name: "flaky", async *stream() { yield "Part"; yield "ial"; throw new Error("socket closed"); } };
  const r = await streamWithFallback([flaky, ok("b", ["OTHER"])], prompt, opts());
  expect(r?.provider).toBe("flaky");
  expect(await collect(r!.tokens)).toBe("Partial");
});
