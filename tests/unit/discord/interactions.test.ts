// @vitest-environment node
import { generateKeyPairSync, sign } from "node:crypto";
import { expect, test, vi } from "vitest";
import { handleInteraction, type InteractionDeps } from "@/lib/discord/interactions";
import { customId } from "@/lib/discord/messages";
import { deferQueue, fakeDiscord, fakeOwnerStore } from "../owner/helpers/fakes";

const { publicKey, privateKey } = generateKeyPairSync("ed25519");
const pub = publicKey.export({ format: "der", type: "spki" }).subarray(-32).toString("hex");
const OWNER = "1111";

function req(body: object, opts: { signed?: boolean; tamper?: boolean } = {}) {
  const raw = JSON.stringify(body);
  const ts = "1796800000";
  const sig = sign(null, Buffer.from(ts + raw), privateKey).toString("hex");
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (opts.signed !== false) Object.assign(headers, { "x-signature-ed25519": sig, "x-signature-timestamp": ts });
  return new Request("https://site.test/api/discord", { method: "POST", headers, body: opts.tamper ? raw.replace("}", ',"x":1}') : raw });
}
const click = (action: Parameters<typeof customId>[0], id: string, user = OWNER) =>
  ({ type: 3, token: "itok", user: { id: user }, data: { custom_id: customId(action, id) } });
const submit = (id: string, value: string, user = OWNER) =>
  ({ type: 5, token: "itok", user: { id: user }, data: { custom_id: customId("modal", id), components: [{ type: 1, components: [{ type: 4, custom_id: "answer", value }] }] } });

async function setup() {
  const s = fakeOwnerStore(); const d = fakeDiscord(); const q = deferQueue();
  const embedPassages = vi.fn(async (t: string[]) => t.map(() => [0.25]));
  const deps: InteractionDeps = { publicKey: pub, ownerId: OWNER, store: s.store, discord: d.discord, embedPassages, defer: q.defer };
  const asked = await s.store.addQuestion({ question: "What's your favorite movie?", context: null, embedding: [0.1] });
  await s.store.updateQuestion(asked.id, { status: "pinged", channelId: "dm1", messageId: "m1" });
  const call = async (body: object) => { const r = await handleInteraction(req(body), deps); return { status: r.status, json: r.status === 200 ? await r.json() : null }; };
  return { s, d, q, deps, id: asked.id, call, embedPassages };
}

test("unsigned or tampered requests are refused, and a missing config is 503", async () => {
  const { deps } = await setup();
  expect((await handleInteraction(req({ type: 1 }, { signed: false }), deps)).status).toBe(401);
  expect((await handleInteraction(req({ type: 1 }, { tamper: true }), deps)).status).toBe(401);
  expect((await handleInteraction(req({ type: 1 }), null)).status).toBe(503);
});

test("a PING gets a PONG", async () => {
  const { call } = await setup();
  expect((await call({ type: 1 })).json).toEqual({ type: 1 });
});

test("someone other than the owner changes nothing", async () => {
  const { call, id, s, q } = await setup();
  const r = await call(click("never", id, "9999"));
  expect(r.json).toMatchObject({ type: 4, data: { flags: 64 } });
  await q.run();
  expect(s.never).toHaveLength(0);
  expect((await s.store.getQuestion(id))!.status).toBe("pinged");
});

test("Answer opens the form; submitting it saves a learned passage and edits the DM", async () => {
  const { call, id, s, d, q } = await setup();
  const open = await call(click("answer", id));
  expect(open.json.type).toBe(9);
  expect(open.json.data.custom_id).toBe(customId("modal", id));
  const sent = await call(submit(id, "Interstellar, by a mile."));
  expect(sent.json).toEqual({ type: 6 });
  await q.run();
  const row = s.learned.get(`learned:${id}#0`)!;
  expect(row).toMatchObject({ sourceId: `learned:${id}`, title: "Answered by Nishanth", href: "/about" });
  expect(row.text).toContain("What's your favorite movie?");
  expect(row.text).toContain("Interstellar, by a mile.");
  expect(row.embedding).toEqual([0.25]);
  expect(await s.store.getQuestion(id)).toMatchObject({ status: "answered", answer: "Interstellar, by a mile." });
  expect(d.originals.at(-1)!.m.content).toContain("Interstellar");
});

test("the same submit delivered twice leaves one learned passage", async () => {
  const { call, id, s, q } = await setup();
  const save = vi.spyOn(s.store, "saveLearned");
  await call(submit(id, "Interstellar.")); await call(submit(id, "Interstellar."));
  await q.run();
  expect(save).toHaveBeenCalledTimes(2);
  expect(save.mock.calls[0][0]).toEqual(save.mock.calls[1][0]);
  expect(s.learned.size).toBe(1);
});

test("a button for an unknown or finished question says it was handled", async () => {
  const { call, id, s, q } = await setup();
  const other = "00000000-0000-4000-8000-999999999999";
  expect((await call(click("answer", other))).json).toMatchObject({ type: 4, data: { flags: 64, content: expect.stringMatching(/already handled/) } });
  await call(click("ignore", id)); await q.run();
  expect((await call(click("never", id))).json).toMatchObject({ type: 4, data: { flags: 64 } });
  await q.run();
  expect(s.never).toHaveLength(0);
});

test("an answer over 1500 characters is refused", async () => {
  const { call, id, s, q } = await setup();
  expect((await call(submit(id, "a".repeat(1501)))).json).toMatchObject({ type: 4, data: { flags: 64 } });
  await q.run();
  expect(s.learned.size).toBe(0);
});

test("Don't share blocks the topic; Undo unblocks it", async () => {
  const { call, id, s, q, embedPassages } = await setup();
  expect((await call(click("never", id))).json).toEqual({ type: 6 });
  await q.run();
  expect(s.never).toEqual([expect.objectContaining({ question: "What's your favorite movie?", origin: "owner", ownerQuestionId: id })]);
  expect(embedPassages).toHaveBeenCalledWith(["What's your favorite movie?"]);
  expect((await s.store.getQuestion(id))!.status).toBe("never");
  await call(click("undo", id)); await q.run();
  expect(s.never).toHaveLength(0);
  expect((await s.store.getQuestion(id))!.status).toBe("pinged");
});

test("Edit prefills the form; Remove deletes the learned answer", async () => {
  const { call, id, s, q } = await setup();
  await call(submit(id, "Interstellar.")); await q.run();
  const edit = await call(click("edit", id));
  expect(JSON.stringify(edit.json.data)).toContain('"value":"Interstellar."');
  await call(click("remove", id)); await q.run();
  expect(s.learned.size).toBe(0);
  expect(await s.store.getQuestion(id)).toMatchObject({ status: "ignored", answer: null });
});
