// @vitest-environment node
import { describe, expect, test, vi } from "vitest";
import { __resetEmbedderForTests, embedInternals, embedPassages, embedQuery } from "@/lib/rag/embed";

const dot = (a: number[], b: number[]) => a.reduce((s, x, i) => s + x * b[i], 0);

describe("embeddings", { timeout: 60_000 }, () => {
  test("embeds to normalized 384-dim vectors", async () => {
    const [v] = await embedPassages(["hello"]);
    expect(v).toHaveLength(384);
    expect(Math.hypot(...v)).toBeCloseTo(1, 3);
  });

  test("a question ranks its own topic first", async () => {
    const q = await embedQuery("what stack did Heimdall use?");
    const [h, c, k] = await embedPassages([
      "Heimdall: Python, MCP, SQLite, SHA-256 / HMAC hash chains. A gateway that checks every tool call an AI agent makes.",
      "CryptoPipeline: an ML forecasting platform for 22+ cryptocurrencies.",
      "I enjoy cooking and playing pickleball.",
    ]);
    expect(dot(q, h)).toBeGreaterThan(dot(q, c));
    expect(dot(q, c)).toBeGreaterThan(dot(q, k));
  });

  test("concurrent loads share one pipeline", async () => {
    __resetEmbedderForTests();
    const spy = vi.spyOn(embedInternals, "load");
    await Promise.all([embedQuery("a"), embedQuery("b")]);
    expect(spy).toHaveBeenCalledTimes(1);
    spy.mockRestore();
  });
});
