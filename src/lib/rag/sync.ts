import { createHash } from "node:crypto";
import type { Passage } from "./passages";
import type { PassageRow, Store } from "./store";

export function hashPassage(p: Passage): string {
  return createHash("sha256").update([p.title, p.href, p.heading, p.text].join("|")).digest("hex");
}

/** What a sync must do to make the database's content rows match `next`. Pure. */
export function planSync(existing: { id: string; content_hash: string }[], next: Passage[]) {
  const have = new Map(existing.map((e) => [e.id, e.content_hash]));
  const wanted = new Set(next.map((p) => p.id));
  const toEmbed = next.filter((p) => have.get(p.id) !== hashPassage(p));
  const toRemove = existing.map((e) => e.id).filter((id) => !wanted.has(id));
  return { toEmbed, toRemove, unchanged: next.length - toEmbed.length };
}

/** Sync on production deploys (Vercel sets VERCEL_ENV) or when forced from a terminal; never on previews. */
export function shouldSync(env: Record<string, string | undefined>, argv: string[]): boolean {
  return env.VERCEL_ENV === "production" || argv.includes("--force");
}

export async function syncContent(
  store: Pick<Store, "existingContent" | "upsert" | "remove">,
  passages: Passage[],
  embed: (texts: string[]) => Promise<number[][]>,
) {
  const plan = planSync(await store.existingContent(), passages);
  if (plan.toEmbed.length) {
    const vectors = await embed(plan.toEmbed.map((p) => p.text));
    const rows: PassageRow[] = plan.toEmbed.map((p, i) => ({ ...p, content_hash: hashPassage(p), embedding: vectors[i] }));
    await store.upsert(rows);
  }
  await store.remove(plan.toRemove);
  return { upserted: plan.toEmbed.length, removed: plan.toRemove.length, unchanged: plan.unchanged };
}
