import { createSessionStore } from "@/lib/chat/deps";
import { handleSession } from "@/lib/chat/session-route";
import { verifyTurnstile } from "@/lib/guard/turnstile";

export async function POST(req: Request) {
  const { env, store } = createSessionStore();
  return handleSession(req, { env, store, verify: verifyTurnstile, now: Date.now });
}
