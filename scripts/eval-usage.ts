import type { Store } from "../src/lib/rag/store";

/** The eval's own daily AI-call counter: running the eval must never spend the visitors' "llm:day" cap. */
export const EVAL_LLM_KEY = "eval:llm:day";

/** Wraps the real store so the daily AI-call bump lands on the eval's own key; everything else is unchanged. */
export function evalStore<S extends Pick<Store, "bumpUsage">>(store: S): S {
  return {
    ...store,
    bumpUsage: (key: string, windowSeconds: number, limit: number) =>
      store.bumpUsage(key === "llm:day" ? EVAL_LLM_KEY : key, windowSeconds, limit),
  };
}
