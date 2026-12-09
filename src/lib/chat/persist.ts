import { OFFLINE_TEXT, type AssistantMessage, type UserMessage } from "./protocol";

// The conversation lives in memory, so in-app navigation keeps it. A full page load would lose it:
// after a new deploy Next.js switches pages with a hard load, and coming back from a page opened in
// the same tab reloads the site. So the thread is also kept in sessionStorage (this tab only, gone
// when it closes) and restored on any page load except a refresh, which still starts a fresh chat.

type Message = UserMessage | AssistantMessage;
export const THREAD_KEY = "ng-chat-thread-v1";
const STATES = new Set(["streaming", "done", "unknown", "fallback", "offline", "error"]);

export function saveThread(storage: Storage, messages: Message[]): void {
  try {
    if (messages.length === 0) storage.removeItem(THREAD_KEY);
    else storage.setItem(THREAD_KEY, JSON.stringify(messages));
  } catch {
    // Storage can be off or full; the chat still works for this page.
  }
}

export function loadThread(storage: Storage, navigationType: string | undefined): Message[] {
  try {
    if (navigationType === "reload") {
      storage.removeItem(THREAD_KEY);
      return [];
    }
    const raw = storage.getItem(THREAD_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(parsed) || !parsed.every(isMessage)) return [];
    return parsed.map(settle);
  } catch {
    return [];
  }
}

/** An answer cut off by the page load can't resume: keep what arrived, or say the chat was offline. */
function settle(m: Message): Message {
  if (m.role !== "assistant" || m.state !== "streaming") return m;
  return m.text ? { ...m, state: "done" } : { ...m, state: "offline", text: OFFLINE_TEXT };
}

function isMessage(v: unknown): v is Message {
  if (typeof v !== "object" || v === null) return false;
  const m = v as Record<string, unknown>;
  if (typeof m.id !== "string" || typeof m.text !== "string") return false;
  if (m.role === "user") return true;
  return m.role === "assistant" && Array.isArray(m.sources) && typeof m.state === "string" && STATES.has(m.state);
}
