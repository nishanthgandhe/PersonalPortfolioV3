// @vitest-environment node
import { expect, test, vi } from "vitest";
import { getPassages } from "@/lib/rag/passages";
import type { PassageRow, Store } from "@/lib/rag/store";
import { hashPassage, planSync, shouldSync, syncContent } from "@/lib/rag/sync";

function fakeStore(opts: { existing: { id: string; content_hash: string }[] }) {
  const store = {
    upserted: [] as PassageRow[],
    removed: [] as string[],
    async existingContent() { return opts.existing; },
    async upsert(rows: PassageRow[]) { store.upserted.push(...rows); },
    async remove(ids: string[]) { store.removed.push(...ids); },
  };
  return store as typeof store & Pick<Store, "existingContent" | "upsert" | "remove">;
}

test("only changed or new passages are embedded, and stale content rows removed", () => {
  const [a, b] = getPassages().slice(0, 2);
  const plan = planSync([{ id: a.id, content_hash: hashPassage(a) }, { id: "gone#x-0", content_hash: "h" }], [a, b]);
  expect(plan.toEmbed.map((p) => p.id)).toEqual([b.id]);
  expect(plan.toRemove).toEqual(["gone#x-0"]);
  expect(plan.unchanged).toBe(1);
});

test("an edited passage is re-embedded", () => {
  const [a] = getPassages();
  const plan = planSync([{ id: a.id, content_hash: "stale" }], [a]);
  expect(plan.toEmbed.map((p) => p.id)).toEqual([a.id]);
  expect(plan.toRemove).toEqual([]);
});

test("sync runs on production deploys or when forced, never on previews or local builds", () => {
  expect(shouldSync({ VERCEL_ENV: "production" }, [])).toBe(true);
  expect(shouldSync({ VERCEL_ENV: "preview" }, [])).toBe(false);
  expect(shouldSync({}, [])).toBe(false);
  expect(shouldSync({}, ["--force"])).toBe(true);
});

test("syncContent embeds only what changed and never touches learned rows", async () => {
  const store = fakeStore({ existing: [] });
  const embed = vi.fn(async (t: string[]) => t.map(() => new Array(384).fill(0)));
  const res = await syncContent(store, getPassages().slice(0, 3), embed);
  expect(res).toEqual({ upserted: 3, removed: 0, unchanged: 0 });
  expect(store.upserted).toHaveLength(3);
  expect(store.upserted[0].content_hash).toMatch(/^[0-9a-f]{64}$/);
  expect(store.removed).toEqual([]);
  expect(embed).toHaveBeenCalledTimes(1);
});

test("syncContent with nothing changed embeds nothing", async () => {
  const ps = getPassages().slice(0, 2);
  const store = fakeStore({ existing: ps.map((p) => ({ id: p.id, content_hash: hashPassage(p) })) });
  const embed = vi.fn(async (t: string[]) => t.map(() => new Array(384).fill(0)));
  expect(await syncContent(store, ps, embed)).toEqual({ upserted: 0, removed: 0, unchanged: 2 });
  expect(embed).not.toHaveBeenCalled();
});
