// Shared contract between the chat UI (Plan 1) and the RAG backend (Plan 2). Do not rename.

export type Turn = { role: "user" | "assistant"; content: string };
export type ChatRequest = { messages: Turn[]; sessionToken?: string; hp?: string }; // hp: honeypot, always empty from real visitors
export type Source = { id: string; title: string; href: string; passage: string };
export type DiagramRef = { slug: string; title: string; figure: string; date: string; caption: string };

export type ChatEvent =
  | { type: "retrieval"; sources: Source[] }
  | { type: "token"; text: string }
  | { type: "diagram"; diagram: DiagramRef }
  | { type: "unknown"; text: string } // not in my notes; text is the reply
  | { type: "fallback"; sources: Source[]; note: string } // no AI model available
  | { type: "offline"; text: string } // backend or database unavailable
  | { type: "error"; text: string }
  | { type: "done" };

export type AssistantState = "streaming" | "done" | "unknown" | "fallback" | "offline" | "error";

export type AssistantMessage = {
  id: string;
  role: "assistant";
  text: string;
  sources: Source[];
  diagram?: DiagramRef;
  state: AssistantState;
  note?: string;
};

export type UserMessage = { id: string; role: "user"; text: string };

export const CHAT_CONTENT_TYPE = "application/x-ndjson";
export const MAX_QUESTION_LENGTH = 500;
/** Earlier answers come back in the history; they're longer than questions (the prompt clips them again). */
export const MAX_HISTORY_REPLY_LENGTH = 2000;
export const HISTORY_TURNS = 6;

export const OFFLINE_TEXT = "The chat is resting for a moment. Everything's still in the other tabs.";
