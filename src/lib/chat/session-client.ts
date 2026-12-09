"use client";

// Gets a chat session token: an invisible Turnstile check (Cloudflare shows a challenge only if it
// needs one), traded at /api/session for a short-lived token kept in memory.

type Turnstile = {
  render(el: HTMLElement, opts: Record<string, unknown>): string;
  execute(id: string): void;
  reset(id: string): void;
  remove(id: string): void;
};
declare global {
  interface Window { turnstile?: Turnstile }
}

const SCRIPT = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
let script: Promise<Turnstile> | null = null;
let cached: { token: string; until: number } | null = null;
let inflight: Promise<string | null> | null = null;

function loadScript(): Promise<Turnstile> {
  script ??= new Promise<Turnstile>((resolve, reject) => {
    if (window.turnstile) return resolve(window.turnstile);
    const s = document.createElement("script");
    s.src = SCRIPT;
    s.async = true;
    s.onload = () => (window.turnstile ? resolve(window.turnstile) : reject(new Error("turnstile missing")));
    s.onerror = () => reject(new Error("turnstile failed to load"));
    document.head.appendChild(s);
  }).catch((e) => {
    script = null;
    throw e;
  });
  return script;
}

function challenge(ts: Turnstile, siteKey: string, container: HTMLElement): Promise<string> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => done(new Error("turnstile timed out")), 30_000);
    let id = "";
    const done = (err: Error | null, token?: string) => {
      clearTimeout(timer);
      try { if (id) ts.remove(id); } catch {}
      if (err) reject(err);
      else resolve(token!);
    };
    id = ts.render(container, {
      sitekey: siteKey,
      execution: "execute",
      appearance: "interaction-only",
      callback: (token: string) => done(null, token),
      "error-callback": () => done(new Error("turnstile error")),
      "expired-callback": () => done(new Error("turnstile expired")),
    });
    ts.execute(id);
  });
}

async function fetchSession(siteKey: string, container: HTMLElement): Promise<string | null> {
  try {
    const ts = await loadScript();
    const turnstileToken = await challenge(ts, siteKey, container);
    const res = await fetch("/api/session", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ token: turnstileToken }),
    });
    if (!res.ok) return null;
    const { token, expiresAt } = (await res.json()) as { token?: string; expiresAt?: number };
    if (!token || !expiresAt) return null;
    cached = { token, until: expiresAt - 60_000 };
    return token;
  } catch {
    return null;
  }
}

/** A valid session token, reusing the cached one until a minute before it expires. Null if the check fails. */
export function getSessionToken(siteKey: string, container: HTMLElement): Promise<string | null> {
  if (cached && Date.now() < cached.until) return Promise.resolve(cached.token);
  inflight ??= fetchSession(siteKey, container).finally(() => { inflight = null; });
  return inflight;
}

export function clearSessionToken() {
  cached = null;
}
