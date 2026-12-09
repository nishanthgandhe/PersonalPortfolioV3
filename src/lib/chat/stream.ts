import type { AssistantMessage, ChatEvent } from "./protocol";

const TERMINAL = new Set<AssistantMessage["state"]>(["unknown", "fallback", "offline", "error"]);

function parseLine(line: string): ChatEvent | undefined {
  if (!line.trim()) return undefined;
  try {
    const ev = JSON.parse(line) as ChatEvent;
    if (ev && typeof ev === "object" && typeof ev.type === "string") return ev;
  } catch {
    // fall through
  }
  return { type: "error", text: "Something went wrong reading that answer." };
}

/** Splits a newline-delimited JSON stream into events, however the bytes are chunked. */
export async function* parseEvents(stream: ReadableStream<Uint8Array>): AsyncGenerator<ChatEvent> {
  const reader = stream.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  try {
    for (;;) {
      const { done, value } = await reader.read();
      buffer += done ? decoder.decode() : decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = done ? "" : (lines.pop() ?? "");
      for (const line of lines) {
        const ev = parseLine(line);
        if (ev) yield ev;
      }
      if (done) return;
    }
  } finally {
    reader.releaseLock();
  }
}

/** Folds one event into an assistant message. Pure. */
export function applyEvent(msg: AssistantMessage, ev: ChatEvent): AssistantMessage {
  switch (ev.type) {
    case "token":
      return { ...msg, text: msg.text + ev.text };
    case "retrieval":
      return { ...msg, sources: ev.sources };
    case "diagram":
      return { ...msg, diagram: ev.diagram };
    case "unknown":
    case "offline":
    case "error":
      return { ...msg, text: ev.text, state: ev.type };
    case "fallback":
      return { ...msg, sources: ev.sources, note: ev.note, state: "fallback" };
    case "done":
      return TERMINAL.has(msg.state) ? msg : { ...msg, state: "done" };
    default:
      return msg; // an event this UI doesn't know yet
  }
}
