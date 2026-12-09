// @vitest-environment node
import { expect, test, vi } from "vitest";
import { evalStore, EVAL_LLM_KEY } from "../../../scripts/eval-usage";
import type { Store } from "../../../src/lib/rag/store";

function store() {
  return {
    search: vi.fn<Store["search"]>(async () => []),
    bumpUsage: vi.fn<Store["bumpUsage"]>(async () => true),
    ping: vi.fn<Store["ping"]>(async () => {}),
  };
}

test("the eval counts AI calls against its own daily key, not the visitors' llm:day cap", async () => {
  const s = store();
  await evalStore(s).bumpUsage("llm:day", 86400, 300);
  expect(s.bumpUsage).toHaveBeenCalledWith(EVAL_LLM_KEY, 86400, 300);
  expect(s.bumpUsage).not.toHaveBeenCalledWith("llm:day", expect.anything(), expect.anything());
  expect(EVAL_LLM_KEY).not.toBe("llm:day");
});

test("other rate-limit keys and search pass through unchanged", async () => {
  const s = store();
  const e = evalStore(s);
  await e.bumpUsage("s:abc", 3600, 20);
  await e.search([0.1], 6);
  expect(s.bumpUsage).toHaveBeenCalledWith("s:abc", 3600, 20);
  expect(s.search).toHaveBeenCalledWith([0.1], 6);
});
