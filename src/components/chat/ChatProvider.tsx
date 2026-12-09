"use client";

import { usePathname, useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  HISTORY_TURNS, MAX_HISTORY_REPLY_LENGTH, MAX_QUESTION_LENGTH, OFFLINE_TEXT,
  type AssistantMessage, type ChatRequest, type Turn, type UserMessage,
} from "@/lib/chat/protocol";
import { loadThread, saveThread } from "@/lib/chat/persist";
import { clearSessionToken, getSessionToken } from "@/lib/chat/session-client";
import { applyEvent, parseEvents } from "@/lib/chat/stream";

const SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;

/** Where Turnstile may show a challenge: the slot above the chat box, or a hidden fallback. */
function turnstileSlot(): HTMLElement {
  const slot = document.querySelector<HTMLElement>("[data-turnstile]");
  if (slot) return slot;
  const el = document.createElement("div");
  el.hidden = true;
  document.body.appendChild(el);
  return el;
}

/** POSTs a question with a session token when the bot check is on; renews an expired session once. */
async function postQuestion(body: ChatRequest, signal: AbortSignal): Promise<Response> {
  const send = async () => {
    const sessionToken = SITE_KEY ? await getSessionToken(SITE_KEY, turnstileSlot()) : undefined;
    return fetch("/api/chat", {
      method: "POST",
      headers: { "content-type": "application/json" },
      // hp is the honeypot field in the chat box: people never see it, so it's empty unless a bot filled it in.
      body: JSON.stringify({ ...body, hp: document.querySelector<HTMLInputElement>("[data-hp]")?.value ?? "", ...(sessionToken ? { sessionToken } : {}) }),
      signal,
    });
  };
  const res = await send();
  if (res.status !== 401 || !SITE_KEY) return res;
  clearSessionToken();
  return send();
}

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
    .map((m) => ({ role: m.role, content: m.role === "assistant" ? m.text.trim().slice(0, MAX_HISTORY_REPLY_LENGTH) : m.text }))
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

  // Bring the conversation back after a full page load (not a refresh), then keep the saved copy current.
  const restored = useRef(false);
  useEffect(() => {
    const nav = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
    const saved = loadThread(sessionStorage, nav?.type);
    restored.current = true;
    if (saved.length === 0) return;
    // New ids must not collide with restored ones (New chat doesn't restart the counter).
    nextId.current = Math.max(...saved.map((m) => Number(m.id.slice(1)) || 0)) + 1;
    messagesRef.current = saved;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- sessionStorage only exists in the browser, after hydration
    setMessages(saved);
  }, []);
  useEffect(() => {
    if (restored.current) saveThread(sessionStorage, messages);
  }, [messages]);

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
        const res = await postQuestion(body, abort.signal);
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
