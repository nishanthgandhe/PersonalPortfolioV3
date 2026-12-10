import type { ServerEnv } from "@/lib/server/env";
import { parseSSE } from "./sse";

export type Prompt = { system: string; user: string };
export type Provider = { name: string; stream(p: Prompt, signal: AbortSignal): AsyncIterable<string> };

export class ProviderError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ProviderError";
  }
}

const MAX_TOKENS = 700;
const TEMPERATURE = 0.2;

async function open(name: string, url: string, init: RequestInit): Promise<ReadableStream<Uint8Array>> {
  let res: Response;
  try {
    res = await fetch(url, init);
  } catch (e) {
    throw new ProviderError(`${name}: ${(e as Error).message}`);
  }
  if (!res.ok || !res.body) {
    void res.body?.cancel().catch(() => {});
    throw new ProviderError(`${name}: HTTP ${res.status}`);
  }
  return res.body;
}

function json<T>(data: string): T | undefined {
  try {
    return JSON.parse(data) as T;
  } catch {
    return undefined;
  }
}

export function geminiProvider(key: string, model: string): Provider {
  return {
    name: "gemini",
    async *stream(p, signal) {
      const body = await open("gemini", `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:streamGenerateContent?alt=sse`, {
        method: "POST",
        signal,
        headers: { "content-type": "application/json", "x-goog-api-key": key },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: p.system }] },
          contents: [{ role: "user", parts: [{ text: p.user }] }],
          // Thinking counts against maxOutputTokens; minimal keeps the whole budget for the answer.
          // (Gemini 3.x rejects the older thinkingBudget: 0.)
          generationConfig: { maxOutputTokens: MAX_TOKENS, temperature: TEMPERATURE, thinkingConfig: { thinkingLevel: "minimal" } },
        }),
      });
      for await (const data of parseSSE(body)) {
        const chunk = json<{ candidates?: { content?: { parts?: { text?: string }[] } }[] }>(data);
        const text = chunk?.candidates?.[0]?.content?.parts?.map((x) => x.text ?? "").join("") ?? "";
        if (text) yield text;
      }
    },
  };
}

export function openAICompatibleProvider(name: string, url: string, key: string, model: string, extra: Record<string, unknown> = {}): Provider {
  return {
    name,
    async *stream(p, signal) {
      const body = await open(name, url, {
        method: "POST",
        signal,
        headers: { "content-type": "application/json", authorization: `Bearer ${key}` },
        body: JSON.stringify({
          model,
          stream: true,
          max_tokens: MAX_TOKENS,
          temperature: TEMPERATURE,
          messages: [{ role: "system", content: p.system }, { role: "user", content: p.user }],
          ...extra,
        }),
      });
      for await (const data of parseSSE(body)) {
        const text = json<{ choices?: { delta?: { content?: string } }[] }>(data)?.choices?.[0]?.delta?.content;
        if (text) yield text;
      }
    },
  };
}

// gpt-oss reasons before answering, and reasoning counts against max_tokens: keep it brief.
export const groqProvider = (key: string, model: string) =>
  openAICompatibleProvider("groq", "https://api.groq.com/openai/v1/chat/completions", key, model,
    model.startsWith("openai/gpt-oss") ? { reasoning_effort: "low" } : {});

// TAMU AI Chat's API (an OpenAI-compatible gateway; model IDs look like "protected.Claude-Opus-5").
export const tamuProvider = (key: string, model: string, baseUrl: string) =>
  openAICompatibleProvider("tamu", `${baseUrl}/api/chat/completions`, key, model);

export const cloudflareProvider = (accountId: string, token: string, model: string) =>
  openAICompatibleProvider("cloudflare", `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(accountId)}/ai/v1/chat/completions`, token, model);

/** Providers in the configured order, skipping any without keys. Reorder with LLM_ORDER. */
export function buildChain(env: ServerEnv): Provider[] {
  const make = {
    tamu: () => (env.tamuKey ? tamuProvider(env.tamuKey, env.tamuModel, env.tamuBaseUrl) : null),
    gemini: () => (env.geminiKey ? geminiProvider(env.geminiKey, env.geminiModel) : null),
    groq: () => (env.groqKey ? groqProvider(env.groqKey, env.groqModel) : null),
    cloudflare: () => (env.cfAccountId && env.cfToken ? cloudflareProvider(env.cfAccountId, env.cfToken, env.cfModel) : null),
  };
  return env.llmOrder.map((n) => make[n]()).filter((p): p is Provider => p !== null);
}
