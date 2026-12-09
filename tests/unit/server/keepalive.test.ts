// @vitest-environment node
import { afterEach, expect, test, vi } from "vitest";
import { postAlert } from "@/lib/server/alert";
import { handleKeepalive } from "@/lib/server/keepalive";
import { getServerEnv } from "@/lib/server/env";

const env = getServerEnv({ CRON_SECRET: "cron-s" });
const req = (auth?: string) => new Request("http://localhost/api/keepalive", { headers: auth ? { authorization: auth } : {} });

afterEach(() => vi.restoreAllMocks());

test("refuses callers without the cron secret", async () => {
  const ping = vi.fn(async () => {});
  expect((await handleKeepalive(req(), { env, store: { ping }, alert: vi.fn() })).status).toBe(401);
  expect((await handleKeepalive(req("Bearer wrong"), { env, store: { ping }, alert: vi.fn() })).status).toBe(401);
  expect(ping).not.toHaveBeenCalled();
});

test("a healthy ping answers ok and sends no alert", async () => {
  const alert = vi.fn<(text: string) => Promise<void>>(async () => {});
  const res = await handleKeepalive(req("Bearer cron-s"), { env, store: { ping: async () => {} }, alert });
  expect(res.status).toBe(200);
  expect(await res.json()).toEqual({ ok: true });
  expect(alert).not.toHaveBeenCalled();
});

test("a failed ping alerts once and answers 503", async () => {
  const alert = vi.fn<(text: string) => Promise<void>>(async () => {});
  const res = await handleKeepalive(req("Bearer cron-s"), { env, store: { ping: async () => { throw new Error("paused"); } }, alert });
  expect(res.status).toBe(503);
  expect(alert).toHaveBeenCalledTimes(1);
  expect(alert.mock.calls[0][0]).toMatch(/ping failed/);
});

test("no database configured counts as a failed ping", async () => {
  const alert = vi.fn<(text: string) => Promise<void>>(async () => {});
  expect((await handleKeepalive(req("Bearer cron-s"), { env, store: null, alert })).status).toBe(503);
  expect(alert).toHaveBeenCalledTimes(1);
});

test("without a cron secret configured, nobody can call it", async () => {
  expect((await handleKeepalive(req("Bearer "), { env: getServerEnv({}), store: { ping: async () => {} }, alert: vi.fn() })).status).toBe(401);
});

test("alerts post to the webhook, and never throw", async () => {
  const f = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(null, { status: 204 }));
  await postAlert("https://discord.example/webhook", "hello");
  expect(JSON.parse((f.mock.calls[0][1] as RequestInit).body as string)).toEqual({ content: "hello" });
  f.mockRejectedValueOnce(new Error("down"));
  await expect(postAlert("https://discord.example/webhook", "x")).resolves.toBeUndefined();
  f.mockClear();
  await postAlert(undefined, "x");
  expect(f).not.toHaveBeenCalled();
});

test("after a healthy ping, waiting questions are sent", async () => {
  const order: string[] = [];
  const catchUp = vi.fn(async () => { order.push("catchUp"); return { sent: 2, expired: 1 }; });
  const res = await handleKeepalive(req("Bearer cron-s"), { env, store: { ping: async () => { order.push("ping"); } }, alert: vi.fn(), catchUp });
  expect(await res.json()).toEqual({ ok: true });
  expect(order).toEqual(["ping", "catchUp"]);
});

test("a failed catch-up alerts once but the ping still counts", async () => {
  const alert = vi.fn<(text: string) => Promise<void>>(async () => {});
  const res = await handleKeepalive(req("Bearer cron-s"), { env, store: { ping: async () => {} }, alert, catchUp: async () => { throw new Error("discord 401"); } });
  expect(res.status).toBe(200);
  expect(await res.json()).toEqual({ ok: true });
  expect(alert).toHaveBeenCalledTimes(1);
  expect(alert.mock.calls[0][0]).toMatch(/waiting questions/);
});

test("no catch-up for unauthorized callers or after a failed ping", async () => {
  const catchUp = vi.fn(async () => ({ sent: 0, expired: 0 }));
  await handleKeepalive(req("Bearer wrong"), { env, store: { ping: async () => {} }, alert: vi.fn(), catchUp });
  await handleKeepalive(req("Bearer cron-s"), { env, store: { ping: async () => { throw new Error("paused"); } }, alert: async () => {}, catchUp });
  expect(catchUp).not.toHaveBeenCalled();
});
