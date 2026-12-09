// @vitest-environment node
import { afterEach, expect, test, vi } from "vitest";
import { createStore } from "@/lib/rag/store";

afterEach(() => vi.restoreAllMocks());

test("a database call that hangs is abandoned after the timeout", async () => {
  vi.spyOn(globalThis, "fetch").mockImplementation((_url, init) =>
    new Promise((_, reject) => init?.signal?.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")))));
  const store = createStore("https://example.supabase.co", "key", { timeoutMs: 50 });
  const started = Date.now();
  await expect(store.bumpUsage("k", 60, 1)).rejects.toThrow();
  expect(Date.now() - started).toBeLessThan(2000);
});
