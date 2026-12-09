import { timingSafeEqual } from "node:crypto";
import type { Store } from "@/lib/rag/store";
import type { ServerEnv } from "./env";

export type KeepaliveDeps = {
  env: ServerEnv;
  store: Pick<Store, "ping"> | null;
  alert: (text: string) => Promise<void>;
  /** Sends questions that missed the daily DM cap (the ask-the-owner loop); absent when it's off. */
  catchUp?: () => Promise<{ sent: number; expired: number }>;
};

function authorized(req: Request, secret: string | undefined): boolean {
  if (!secret) return false;
  const given = Buffer.from(req.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${secret}`);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

/** The daily cron: a tiny query keeps the free Supabase project from pausing, and a failure pings Discord. */
export async function handleKeepalive(req: Request, deps: KeepaliveDeps): Promise<Response> {
  const headers = { "cache-control": "no-store" };
  if (!authorized(req, deps.env.cronSecret)) return new Response(null, { status: 401, headers });
  try {
    if (!deps.store) throw new Error("Supabase isn't configured");
    await deps.store.ping();
  } catch (e) {
    await deps.alert(`Portfolio chat: the daily database ping failed — ${(e as Error).message}. The chat may be offline until it's fixed.`);
    return Response.json({ ok: false }, { status: 503, headers });
  }
  if (deps.catchUp) {
    try {
      await deps.catchUp();
    } catch (e) {
      await deps.alert(`Portfolio chat: couldn't send waiting questions to Discord — ${(e as Error).message}. They'll be tried again tomorrow.`);
    }
  }
  return Response.json({ ok: true }, { headers });
}
