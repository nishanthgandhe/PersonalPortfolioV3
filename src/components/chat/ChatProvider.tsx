"use client";

import { usePathname, useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  HISTORY_TURNS, MAX_QUESTION_LENGTH, OFFLINE_TEXT,
  type AssistantMessage, type ChatRequest, type Turn, type UserMessage,
} from "@/lib/chat/protocol";
import { applyEvent, parseEvents } from "@/lib/chat/stream";

export type ChatMessage = UserMessage | AssistantMessage;

type ChatApi = {
  messages: ChatMessage[];
  streaming: boolean;
  ask: (question: string) => void;
  reset: () => void;
};

const ChatContext = createContext<ChatApi | null>(null);

export function useChat(): ChatApi {
  const ctx = useContext(ChatContext);
  if (!ctx) throw new Error("useChat must be used inside <ChatProvider>");
  return ctx;
}

function toHistory(messages: ChatMessage[]): Turn[] {
  return messages
    .filter((m) => m.role === "user" || m.state === "done")
    .map((m) => ({ role: m.role, content: m.text }))
    .slice(-HISTORY_TURNS);
}

export function ChatProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [streaming, setStreaming] = useState(false);

  // Refs let `ask` stay stable while reading the latest values.
  const messagesRef = useRef(messages);
  const streamingRef = useRef(false);
  const pathnameRef = useRef(pathname);
  const nextId = useRef(0);
  const pending = useRef<string | null>(null);
  const askRef = useRef<(q: string) => void>(() => {});
  const controller = useRef<AbortController | null>(null);
  useEffect(() => { messagesRef.current = messages; }, [messages]);
  useEffect(() => { pathnameRef.current = pathname; }, [pathname]);

  const update = useCallback((id: string, fn: (m: AssistantMessage) => AssistantMessage) => {
    setMessages((prev) => prev.map((m) => (m.id === id && m.role === "assistant" ? fn(m) : m)));
  }, []);

  const ask = useCallback((question: string) => {
    const q = question.trim();
    if (!q || q.length > MAX_QUESTION_LENGTH) return;
    if (pathnameRef.current !== "/") router.push("/");
    if (streamingRef.current) {
      // One answer at a time: hold the latest question and send it when this answer finishes.
      pending.current = q;
      return;
    }

    const user: UserMessage = { id: `m${nextId.current++}`, role: "user", text: q };
    const reply: AssistantMessage = { id: `m${nextId.current++}`, role: "assistant", text: "", sources: [], state: "streaming" };
    const body: ChatRequest = { messages: toHistory([...messagesRef.current, user]) };

    streamingRef.current = true;
    setStreaming(true);
    setMessages((prev) => [...prev, user, reply]);
    const abort = new AbortController();
    controller.current = abort;

    void (async () => {
      try {
        const res = await fetch("/api/chat", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(body),
          signal: abort.signal,
        });
        if (!res.ok || !res.body) throw new Error(`chat request failed: ${res.status}`);
        for await (const ev of parseEvents(res.body)) update(reply.id, (m) => applyEvent(m, ev));
        // A stream that ended without saying anything (e.g. the server was cut off) must not look broken.
        update(reply.id, (m) =>
          m.state !== "streaming" ? m
            : !m.text && m.sources.length === 0 ? applyEvent(m, { type: "offline", text: OFFLINE_TEXT })
            : { ...m, state: "done" });
      } catch {
        if (abort.signal.aborted) return; // New chat: the thread is gone, and reset() already cleaned up.
        update(reply.id, (m) => applyEvent(m, { type: "offline", text: OFFLINE_TEXT }));
      } finally {
        if (abort.signal.aborted) return;
        controller.current = null;
        streamingRef.current = false;
        setStreaming(false);
        const next = pending.current;
        pending.current = null;
        if (next) askRef.current(next);
      }
    })();
  }, [router, update]);
  useEffect(() => { askRef.current = ask; }, [ask]);

  /** New chat: stop any answer in progress, drop a queued question, and clear the thread. */
  const reset = useCallback(() => {
    controller.current?.abort();
    controller.current = null;
    pending.current = null;
    streamingRef.current = false;
    setStreaming(false);
    setMessages([]);
  }, []);

  const api = useMemo(() => ({ messages, streaming, ask, reset }), [messages, streaming, ask, reset]);
  return <ChatContext.Provider value={api}>{children}</ChatContext.Provider>;
}
