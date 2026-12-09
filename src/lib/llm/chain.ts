import type { Prompt, Provider } from "./providers";

const TIMEOUT = Symbol("timeout");

/**
 * Tries each provider in turn until one produces real text. A provider fails over if it errors, stays
 * silent past `firstTokenMs`, or ends without any text. Once text has started, later errors just end the
 * answer: switching providers mid-answer would repeat or contradict what the visitor already read.
 */
export async function streamWithFallback(
  chain: Provider[],
  prompt: Prompt,
  opts: { signal: AbortSignal; firstTokenMs?: number },
): Promise<{ provider: string; tokens: AsyncIterable<string> } | null> {
  const limit = opts.firstTokenMs ?? 8000;
  for (const provider of chain) {
    if (opts.signal.aborted) return null;
    const ctrl = new AbortController();
    const onAbort = () => ctrl.abort();
    opts.signal.addEventListener("abort", onAbort, { once: true });
    const it = provider.stream(prompt, ctrl.signal)[Symbol.asyncIterator]();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const timeout = new Promise<typeof TIMEOUT>((resolve) => { timer = setTimeout(() => resolve(TIMEOUT), limit); });
    let first: string | null = null;
    try {
      for (;;) {
        const step = await Promise.race([it.next(), timeout]);
        if (step === TIMEOUT || step.done) break;
        if (step.value.trim()) { first = step.value; break; }
      }
    } catch {
      first = null;
    } finally {
      clearTimeout(timer);
    }
    if (first === null) {
      ctrl.abort();
      opts.signal.removeEventListener("abort", onAbort);
      void it.return?.().catch(() => {});
      continue;
    }
    const head = first;
    return {
      provider: provider.name,
      tokens: (async function* () {
        try {
          yield head;
          for (;;) {
            const step = await it.next();
            if (step.done) return;
            if (step.value) yield step.value;
          }
        } catch {
          // Text already reached the visitor: end the answer here rather than switch providers.
        } finally {
          opts.signal.removeEventListener("abort", onAbort);
        }
      })(),
    };
  }
  return null;
}
