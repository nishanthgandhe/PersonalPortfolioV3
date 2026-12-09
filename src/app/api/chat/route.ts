import { CHAT_CONTENT_TYPE, OFFLINE_TEXT, type ChatEvent } from "@/lib/chat/protocol";

// Plan 1 stub: the real RAG backend (Plan 2) replaces this body and keeps the event contract.
export async function POST() {
  const events: ChatEvent[] = [{ type: "offline", text: OFFLINE_TEXT }, { type: "done" }];
  return new Response(events.map((e) => JSON.stringify(e)).join("\n") + "\n", {
    headers: { "content-type": CHAT_CONTENT_TYPE, "cache-control": "no-store" },
  });
}
