// @vitest-environment node
import { afterEach, expect, test, vi } from "vitest";
import { geminiProvider, groqProvider, cloudflareProvider, tamuProvider, ProviderError, buildChain } from "@/lib/llm/providers";
import { getServerEnv } from "@/lib/server/env";

const prompt = { system: "S", user: "U" };
const sse = (lines: string[]) =>
  new Response(new ReadableStream({
    start(c) { for (const l of lines) c.enqueue(new TextEncoder().encode(l)); c.close(); },
  }), { status: 200, headers: { "content-type": "text/event-stream" } });

async function collect(it: AsyncIterable<string>) { const out: string[] = []; for await (const t of it) out.push(t); return out; }

afterEach(() => vi.restoreAllMocks());

test("Gemini sends the key in a header and yields text from SSE parts", async () => {
  const f = vi.spyOn(globalThis, "fetch").mockResolvedValue(sse([
    'data: {"candidates":[{"content":{"parts":[{"text":"Hel"}]}}]}\n\n',
    'data: {"candidates":[{"content":{"parts":[{"text":"lo"}]}}]}\n\n',
  ]));
  const out = await collect(geminiProvider("SECRET", "gemini-x").stream(prompt, new AbortController().signal));
  expect(out.join("")).toBe("Hello");
  const [url, init] = f.mock.calls[0] as [string, RequestInit];
  expect(url).toContain("/models/gemini-x:streamGenerateContent?alt=sse");
  expect(url).not.toContain("SECRET");
  expect((init.headers as Record<string, string>)["x-goog-api-key"]).toBe("SECRET");
  const body = JSON.parse(init.body as string);
  expect(body.systemInstruction.parts[0].text).toBe("S");
  expect(body.generationConfig.maxOutputTokens).toBe(700); // room for a 180-word expanded answer plus any reasoning the model counts against it
});

test("OpenAI-style SSE yields deltas and stops at [DONE]", async () => {
  const f = vi.spyOn(globalThis, "fetch").mockResolvedValue(sse([
    'data: {"choices":[{"delta":{"content":"Hi"}}]}\n\ndata: {"choices":[{"delta":{"content":" there"}}]}\n\n',
    "data: [DONE]\n\n",
    'data: {"choices":[{"delta":{"content":"IGNORED"}}]}\n\n',
  ]));
  const out = await collect(groqProvider("K", "llama").stream(prompt, new AbortController().signal));
  expect(out.join("")).toBe("Hi there");
  const [url, init] = f.mock.calls[0] as [string, RequestInit];
  expect(url).toBe("https://api.groq.com/openai/v1/chat/completions");
  expect((init.headers as Record<string, string>).authorization).toBe("Bearer K");
});

test("Cloudflare uses the account's OpenAI-compatible endpoint", async () => {
  const f = vi.spyOn(globalThis, "fetch").mockResolvedValue(sse(['data: {"choices":[{"delta":{"content":"ok"}}]}\n\n', "data: [DONE]\n\n"]));
  expect((await collect(cloudflareProvider("ACC", "T", "@cf/m").stream(prompt, new AbortController().signal))).join("")).toBe("ok");
  expect(f.mock.calls[0][0]).toBe("https://api.cloudflare.com/client/v4/accounts/ACC/ai/v1/chat/completions");
});

test("a 429 throws ProviderError before any text", async () => {
  vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response("slow down", { status: 429 }));
  await expect(collect(groqProvider("K", "m").stream(prompt, new AbortController().signal))).rejects.toBeInstanceOf(ProviderError);
});

test("the chain follows LLM_ORDER and skips providers without keys", () => {
  const chain = buildChain(getServerEnv({ LLM_ORDER: "groq,gemini,cloudflare", GROQ_API_KEY: "g", GEMINI_API_KEY: "m" }));
  expect(chain.map((p) => p.name)).toEqual(["groq", "gemini"]);
});

test("Gemini thinking is minimal, so the token budget goes to the answer", async () => {
  const f = vi.spyOn(globalThis, "fetch").mockResolvedValue(sse(['data: {"candidates":[{"content":{"parts":[{"text":"x"}]}}]}\n\n']));
  await collect(geminiProvider("K", "gemini-x").stream(prompt, new AbortController().signal));
  expect(JSON.parse((f.mock.calls[0][1] as RequestInit).body as string).generationConfig.thinkingConfig).toEqual({ thinkingLevel: "minimal" });
});

test("gpt-oss on Groq reasons briefly; other models get no reasoning field", async () => {
  const f = vi.spyOn(globalThis, "fetch").mockImplementation(async () => sse(['data: {"choices":[{"delta":{"content":"ok"}}]}\n\n', "data: [DONE]\n\n"]));
  await collect(groqProvider("K", "openai/gpt-oss-20b").stream(prompt, new AbortController().signal));
  await collect(groqProvider("K", "qwen/qwen3.8-27b").stream(prompt, new AbortController().signal));
  await collect(cloudflareProvider("A", "T", "@cf/meta/llama-3.3-70b-instruct-fp8-fast").stream(prompt, new AbortController().signal));
  const bodies = f.mock.calls.map((c) => JSON.parse((c[1] as RequestInit).body as string));
  expect(bodies[0].reasoning_effort).toBe("low");
  expect(bodies[1]).not.toHaveProperty("reasoning_effort");
  expect(bodies[2]).not.toHaveProperty("reasoning_effort");
});

test("TAMU AI comes first when its key is set, on its OpenAI-style endpoint", async () => {
  const chain = buildChain(getServerEnv({ TAMU_AI_API_KEY: "t", GEMINI_API_KEY: "m" }));
  expect(chain.map((p) => p.name)).toEqual(["tamu", "gemini"]);
  const f = vi.spyOn(globalThis, "fetch").mockResolvedValue(sse(['data: {"choices":[{"delta":{"content":"hi"}}]}\n\n', "data: [DONE]\n\n"]));
  expect((await collect(tamuProvider("t", "protected.Claude-Opus-5", "https://chat-api.tamu.ai").stream(prompt, new AbortController().signal))).join("")).toBe("hi");
  const [url, init] = f.mock.calls[0] as [string, RequestInit];
  expect(url).toBe("https://chat-api.tamu.ai/api/chat/completions");
  expect((init.headers as Record<string, string>).authorization).toBe("Bearer t");
  expect(JSON.parse(init.body as string).model).toBe("protected.Claude-Opus-5");
});
