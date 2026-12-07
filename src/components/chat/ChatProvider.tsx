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
  useEffect(() => { messagesRef.current = messages; }, [messages]);
  useEffect(() => { pathnameRef.current = pathname; }, [pathname]);

  const update = useCallback((id: string, fn: (m: AssistantMessage) => AssistantMessage) => {
    setMessages((prev) => prev.map((m) => (m.id === id && m.role === "assistant" ? fn(m) : m)));
  }, []);

  const ask = useCallback((question: string) => {
    const q = question.trim();
    if (!q || q.length > MAX_QUESTION_LENGTH || streamingRef.current) return;
    if (pathnameRef.current !== "/") router.push("/");

    const user: UserMessage = { id: `m${nextId.current++}`, role: "user", text: q };
    const reply: AssistantMessage = { id: `m${nextId.current++}`, role: "assistant", text: "", sources: [], state: "streaming" };
    const body: ChatRequest = { messages: toHistory([...messagesRef.current, user]) };

    streamingRef.current = true;
    setStreaming(true);
    setMessages((prev) => [...prev, user, reply]);

    void (async () => {
      try {
        const res = await fetch("/api/chat", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(body),
        });
        if (!res.ok || !res.body) throw new Error(`chat request failed: ${res.status}`);
        for await (const ev of parseEvents(res.body)) update(reply.id, (m) => applyEvent(m, ev));
        update(reply.id, (m) => (m.state === "streaming" ? { ...m, state: "done" } : m));
      } catch {
        update(reply.id, (m) => applyEvent(m, { type: "offline", text: OFFLINE_TEXT }));
      } finally {
        streamingRef.current = false;
        setStreaming(false);
      }
    })();
  }, [router, update]);

  const reset = useCallback(() => {
    if (!streamingRef.current) setMessages([]);
  }, []);

  const api = useMemo(() => ({ messages, streaming, ask, reset }), [messages, streaming, ask, reset]);
  return <ChatContext.Provider value={api}>{children}</ChatContext.Provider>;
}
