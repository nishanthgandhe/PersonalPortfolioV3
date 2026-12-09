// @vitest-environment node
import { afterEach, expect, test, vi } from "vitest";
import { createOwnerStore } from "@/lib/owner/store";

afterEach(() => vi.restoreAllMocks());

test.each(["neverShareScore", "addQuestion"] as const)("%s gives up after the timeout", async (method) => {
  vi.spyOn(globalThis, "fetch").mockImplementation((_url, init) =>
    new Promise((_, reject) => init?.signal?.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")))));
  const store = createOwnerStore("https://example.supabase.co", "key", { timeoutMs: 50 });
  const started = Date.now();
  const call = method === "neverShareScore" ? store.neverShareScore([0.1]) : store.addQuestion({ question: "q", context: null, embedding: [0.1] });
  await expect(call).rejects.toThrow();
  expect(Date.now() - started).toBeLessThan(1000);
});
