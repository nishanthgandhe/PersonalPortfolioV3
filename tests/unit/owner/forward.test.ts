// @vitest-environment node
import { expect, test, vi } from "vitest";
import { forwardQuestion, OWNER_LIMITS, sendWaiting } from "@/lib/owner/forward";
import { deferQueue, fakeDiscord, fakeOwnerStore } from "./helpers/fakes";

const input = (question: string, sessionKey = "s1") => ({ question, context: null, embedding: [0.1], sessionKey });

test("a new question is stored, pinged after the response, and marked pinged", async () => {
  const s = fakeOwnerStore(); const d = fakeDiscord(); const q = deferQueue();
  expect(await forwardQuestion(input("What's your favorite movie?"), { store: s.store, discord: d.discord, defer: q.defer })).toBe("pinged");
  expect(d.dms).toHaveLength(0);
  await q.run();
  expect(d.dms).toHaveLength(1);
  const [stored] = s.questions.values();
  expect(stored).toMatchObject({ status: "pinged", channelId: "dm1", messageId: "m1" });
});

test("a near-duplicate of an open question is grouped and its DM updated", async () => {
  const s = fakeOwnerStore({ nearest: 0.95 }); const d = fakeDiscord(); const q = deferQueue();
  const deps = { store: s.store, discord: d.discord, defer: q.defer };
  await forwardQuestion(input("What's your favorite movie?"), deps); await q.run();
  expect(await forwardQuestion(input("fav film?", "s2"), deps)).toBe("grouped");
  await q.run();
  expect(s.questions.size).toBe(1);
  expect(d.edits).toHaveLength(1);
  expect(d.edits[0].m.content).toContain("asked 2 times");
});

test("grouping into a question not yet DMed edits nothing", async () => {
  const s = fakeOwnerStore({ nearest: 0.95 }); const d = fakeDiscord(); const q = deferQueue();
  const deps = { store: s.store, discord: d.discord, defer: q.defer };
  await forwardQuestion(input("a"), deps); // deferred DM not run yet: no message id
  expect(await forwardQuestion(input("a again", "s2"), deps)).toBe("grouped");
  q.jobs.splice(0); // drop the first question's DM
  await q.run();
  expect(d.edits).toHaveLength(0);
});

test("a fourth question from one session is dropped and not stored", async () => {
  const s = fakeOwnerStore(); const d = fakeDiscord(); const q = deferQueue();
  const deps = { store: s.store, discord: d.discord, defer: q.defer };
  for (let i = 0; i < OWNER_LIMITS.perSession; i++) expect(await forwardQuestion(input(`q${i}`), deps)).toBe("pinged");
  expect(await forwardQuestion(input("q4"), deps)).toBe("dropped");
  expect(s.questions.size).toBe(OWNER_LIMITS.perSession);
});

test("past the daily DM cap, questions wait without a DM; past the backlog they're dropped", async () => {
  const s = fakeOwnerStore(); const d = fakeDiscord(); const q = deferQueue();
  const deps = { store: s.store, discord: d.discord, defer: q.defer };
  for (let i = 0; i < OWNER_LIMITS.dmPerDay; i++) await forwardQuestion(input(`q${i}`, `s${i}`), deps);
  await q.run();
  expect(await forwardQuestion(input("eleventh", "sx"), deps)).toBe("queued");
  await q.run();
  expect(d.dms).toHaveLength(OWNER_LIMITS.dmPerDay);
  for (let i = 1; i < OWNER_LIMITS.maxWaiting; i++) await forwardQuestion(input(`w${i}`, `t${i}`), deps);
  expect(await s.store.countWaiting()).toBe(OWNER_LIMITS.maxWaiting);
  expect(await forwardQuestion(input("one too many", "tz"), deps)).toBe("dropped");
});

test("a failed DM leaves the question waiting for the daily catch-up", async () => {
  const s = fakeOwnerStore(); const d = fakeDiscord({ failDm: true }); const q = deferQueue();
  vi.spyOn(console, "error").mockImplementation(() => {});
  expect(await forwardQuestion(input("x"), { store: s.store, discord: d.discord, defer: q.defer })).toBe("pinged");
  await q.run();
  expect([...s.questions.values()][0].status).toBe("waiting");
});

test("the catch-up expires old questions, then sends the oldest first up to the cap", async () => {
  const s = fakeOwnerStore(); const d = fakeDiscord();
  const expire = vi.spyOn(s.store, "expireOld");
  for (let i = 0; i < 12; i++) await s.store.addQuestion({ question: `w${i}`, context: null, embedding: [0] });
  const res = await sendWaiting({ store: s.store, discord: d.discord });
  expect(expire).toHaveBeenCalledWith(OWNER_LIMITS.maxAgeDays);
  expect(res.sent).toBe(OWNER_LIMITS.dmPerDay);
  expect(d.dms[0].content).toContain("w0");
  expect([...s.questions.values()].filter((x) => x.status === "pinged")).toHaveLength(OWNER_LIMITS.dmPerDay);
});

test("a question answered meanwhile isn't grouped into, and its DM isn't overwritten", async () => {
  const s = fakeOwnerStore({ nearest: 0.95 }); const d = fakeDiscord(); const q = deferQueue();
  const deps = { store: s.store, discord: d.discord, defer: q.defer };
  await forwardQuestion(input("What's your favorite movie?"), deps); await q.run();
  const [first] = s.questions.values();
  // He answers before the near-duplicate arrives: the RPC refuses to count it, so it's a new question.
  await s.store.updateQuestion(first.id, { status: "answered" });
  vi.spyOn(s.store, "nearestOpen").mockResolvedValueOnce({ question: { ...first, status: "pinged" }, similarity: 0.95 });
  expect(await forwardQuestion(input("fav film?", "s2"), deps)).toBe("pinged");
  expect(d.edits).toHaveLength(0);
});

test("a grouped DM edit is skipped if he answered before it ran", async () => {
  const s = fakeOwnerStore({ nearest: 0.95 }); const d = fakeDiscord(); const q = deferQueue();
  const deps = { store: s.store, discord: d.discord, defer: q.defer };
  await forwardQuestion(input("What's your favorite movie?"), deps); await q.run();
  expect(await forwardQuestion(input("fav film?", "s2"), deps)).toBe("grouped");
  const [first] = s.questions.values();
  await s.store.updateQuestion(first.id, { status: "answered" });
  await q.run();
  expect(d.edits).toHaveLength(0);
});
