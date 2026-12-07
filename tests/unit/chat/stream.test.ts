import { expect, test } from "vitest";
import type { AssistantMessage, ChatEvent } from "@/lib/chat/protocol";
import { applyEvent, parseEvents } from "@/lib/chat/stream";

const enc = (parts: string[]) =>
  new ReadableStream<Uint8Array>({
    start(c) {
      parts.forEach((p) => c.enqueue(new TextEncoder().encode(p)));
      c.close();
    },
  });

async function collect(parts: string[]) {
  const out: ChatEvent[] = [];
  for await (const e of parseEvents(enc(parts))) out.push(e);
  return out;
}

const fresh = (): AssistantMessage => ({ id: "1", role: "assistant", text: "", sources: [], state: "streaming" });

test("events split across chunks are yielded once each", async () => {
  expect(await collect(['{"type":"tok', 'en","text":"Hi"}\n{"type":"done"}\n'])).toEqual([{ type: "token", text: "Hi" }, { type: "done" }]);
});

test("several events in one chunk", async () => {
  expect(await collect(['{"type":"token","text":"a"}\n{"type":"token","text":"b"}\n'])).toHaveLength(2);
});

test("a multi-byte character split across chunks survives", async () => {
  const bytes = new TextEncoder().encode('{"type":"token","text":"Résumé"}\n');
  const stream = new ReadableStream<Uint8Array>({ start(c) { c.enqueue(bytes.slice(0, 26)); c.enqueue(bytes.slice(26)); c.close(); } });
  const out: ChatEvent[] = [];
  for await (const e of parseEvents(stream)) out.push(e);
  expect(out).toEqual([{ type: "token", text: "Résumé" }]);
});

test("a final line without a trailing newline is still yielded", async () => {
  expect(await collect(['{"type":"done"}'])).toEqual([{ type: "done" }]);
});

test("blank lines are skipped", async () => {
  expect(await collect(['\n\n{"type":"done"}\n\n'])).toEqual([{ type: "done" }]);
});

test("garbage line becomes an error event", async () => {
  const out = await collect(["nope\n"]);
  expect(out[0].type).toBe("error");
});

test("applyEvent accumulates tokens and finishes", () => {
  let m = fresh();
  m = applyEvent(m, { type: "token", text: "At " });
  m = applyEvent(m, { type: "token", text: "Capital One" });
  m = applyEvent(m, { type: "done" });
  expect(m).toMatchObject({ text: "At Capital One", state: "done" });
});

test("retrieval sets sources and diagram sets the diagram", () => {
  const src = { id: "project:heimdall", title: "Heimdall", href: "/projects/heimdall", passage: "..." };
  const dia = { slug: "heimdall", title: "Heimdall", figure: "Fig. 1", date: "Fall 2026", caption: "c" };
  const m = applyEvent(applyEvent(fresh(), { type: "retrieval", sources: [src] }), { type: "diagram", diagram: dia });
  expect(m.sources).toEqual([src]);
  expect(m.diagram).toEqual(dia);
});

test("fallback sets sources, note and state", () => {
  const m = applyEvent(fresh(), { type: "fallback", sources: [], note: "AI is resting" });
  expect(m).toMatchObject({ state: "fallback", note: "AI is resting" });
});

test("offline stays offline after done", () => {
  const m = applyEvent(applyEvent(fresh(), { type: "offline", text: "x" }), { type: "done" });
  expect(m).toMatchObject({ state: "offline", text: "x" });
});

test("unknown and error set text and state", () => {
  expect(applyEvent(fresh(), { type: "unknown", text: "I don't know" })).toMatchObject({ state: "unknown", text: "I don't know" });
  expect(applyEvent(fresh(), { type: "error", text: "oops" })).toMatchObject({ state: "error", text: "oops" });
});

test("applyEvent does not mutate its input", () => {
  const m = fresh();
  applyEvent(m, { type: "token", text: "x" });
  expect(m.text).toBe("");
});

test("an unrecognized event type leaves the message unchanged", () => {
  const m = fresh();
  expect(applyEvent(m, { type: "future-thing" } as unknown as ChatEvent)).toBe(m);
});
