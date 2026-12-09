// @vitest-environment node
import { expect, test } from "vitest";
import { createDiscord } from "@/lib/discord/api";

const msg = { content: "hi", components: [], allowed_mentions: { parse: [] as [] } };

function fakeFetch(status = 200) {
  const calls: { url: string; method: string; auth: string | null; body: unknown }[] = [];
  const f = (async (url: string, init: RequestInit) => {
    calls.push({ url, method: init.method ?? "GET", auth: new Headers(init.headers).get("authorization"), body: init.body ? JSON.parse(String(init.body)) : null });
    if (status !== 200) return new Response("nope", { status });
    if (url.endsWith("/users/@me/channels")) return Response.json({ id: "chan1" });
    return Response.json({ id: "msg" + calls.length, channel_id: "chan1" });
  }) as unknown as typeof fetch;
  return { f, calls };
}

test("dmOwner opens the DM channel once and posts there with the bot token", async () => {
  const { f, calls } = fakeFetch();
  const d = createDiscord({ token: "T", ownerId: "42", appId: "A", fetch: f });
  const a = await d.dmOwner(msg);
  await d.dmOwner(msg);
  expect(calls.filter((c) => c.url.endsWith("/users/@me/channels"))).toHaveLength(1);
  expect(calls[0].body).toEqual({ recipient_id: "42" });
  expect(calls[1].url).toMatch(/\/channels\/chan1\/messages$/);
  expect(calls.every((c) => c.auth === "Bot T")).toBe(true);
  expect(a.channelId).toBe("chan1");
  expect(a.messageId).toMatch(/^msg/);
});

test("a failed call throws with its status", async () => {
  const { f } = fakeFetch(500);
  await expect(createDiscord({ token: "T", ownerId: "42", appId: "A", fetch: f }).dmOwner(msg)).rejects.toThrow(/500/);
});

test("editOriginal patches the interaction's original message", async () => {
  const { f, calls } = fakeFetch();
  await createDiscord({ token: "T", ownerId: "42", appId: "A", fetch: f }).editOriginal("itok", msg);
  expect(calls[0].method).toBe("PATCH");
  expect(calls[0].url).toMatch(/\/webhooks\/A\/itok\/messages\/@original$/);
});

test("editMessage patches the message in its channel", async () => {
  const { f, calls } = fakeFetch();
  await createDiscord({ token: "T", ownerId: "42", appId: "A", fetch: f }).editMessage("c9", "m9", msg);
  expect(calls[0]).toMatchObject({ method: "PATCH" });
  expect(calls[0].url).toMatch(/\/channels\/c9\/messages\/m9$/);
});
