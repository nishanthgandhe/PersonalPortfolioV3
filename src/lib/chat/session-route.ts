import { clientIp, hashKey, isBrowser, LIMITS } from "@/lib/guard/screen";
import { issueSession } from "@/lib/guard/session";
import type { verifyTurnstile } from "@/lib/guard/turnstile";
import type { Store } from "@/lib/rag/store";
import type { ServerEnv } from "@/lib/server/env";

export type SessionDeps = {
  env: ServerEnv;
  store: Pick<Store, "bumpUsage"> | null;
  verify: typeof verifyTurnstile;
  now: () => number;
};

const NO_STORE = { "cache-control": "no-store" };

/** Trades a Turnstile token for a short-lived chat session token. */
export async function handleSession(req: Request, deps: SessionDeps): Promise<Response> {
  const { env, store } = deps;
  if (!store || !env.sessionSecret || !env.turnstileSecret) return new Response(null, { status: 503, headers: NO_STORE });
  if (!isBrowser(req.headers)) return new Response(null, { status: 403, headers: NO_STORE });
  let token = "";
  try {
    const body = (await req.json()) as { token?: unknown };
    if (typeof body.token === "string" && body.token.length <= 4096) token = body.token;
  } catch {}
  const ip = clientIp(req.headers);
  if (!(await deps.verify(token, env.turnstileSecret, ip))) return new Response(null, { status: 403, headers: NO_STORE });
  try {
    if (!(await store.bumpUsage(`n:${hashKey(ip, env.sessionSecret)}`, 3600, LIMITS.sessionsPerIpPerHour))) {
      return new Response(null, { status: 429, headers: NO_STORE });
    }
  } catch {
    return new Response(null, { status: 503, headers: NO_STORE });
  }
  return Response.json(issueSession(env.sessionSecret, deps.now()), { headers: NO_STORE });
}
