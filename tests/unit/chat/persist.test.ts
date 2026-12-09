import { beforeEach, expect, test } from "vitest";
import { THREAD_KEY, loadThread, saveThread } from "@/lib/chat/persist";
import type { ChatMessage } from "@/components/chat/ChatProvider";

const done: ChatMessage[] = [
  { id: "m0", role: "user", text: "How does Heimdall work?" },
  { id: "m1", role: "assistant", text: "It checks every tool call.", sources: [], state: "done" },
];

beforeEach(() => sessionStorage.clear());

test("a saved thread comes back on a page load that isn't a refresh", () => {
  saveThread(sessionStorage, done);
  expect(loadThread(sessionStorage, "navigate")).toEqual(done);
  expect(loadThread(sessionStorage, "back_forward")).toEqual(done);
});

test("a refresh starts a fresh chat and forgets the saved thread", () => {
  saveThread(sessionStorage, done);
  expect(loadThread(sessionStorage, "reload")).toEqual([]);
  expect(sessionStorage.getItem(THREAD_KEY)).toBeNull();
});

test("an empty thread clears storage (New chat)", () => {
  saveThread(sessionStorage, done);
  saveThread(sessionStorage, []);
  expect(sessionStorage.getItem(THREAD_KEY)).toBeNull();
});

test("an answer cut off by the page load is kept as far as it got, or marked offline if it had nothing", () => {
  saveThread(sessionStorage, [...done,
    { id: "m2", role: "user", text: "and the stack?" },
    { id: "m3", role: "assistant", text: "Python and", sources: [], state: "streaming" }]);
  expect(loadThread(sessionStorage, "navigate")[3]).toMatchObject({ text: "Python and", state: "done" });
  saveThread(sessionStorage, [...done,
    { id: "m2", role: "user", text: "and the stack?" },
    { id: "m3", role: "assistant", text: "", sources: [], state: "streaming" }]);
  expect(loadThread(sessionStorage, "navigate")[3]).toMatchObject({ state: "offline" });
});

test.each(["not json", "{}", '[{"role":"admin"}]', '[{"id":"m0","role":"user","text":5}]'])("garbage in storage (%s) is ignored", (raw) => {
  sessionStorage.setItem(THREAD_KEY, raw);
  expect(loadThread(sessionStorage, "navigate")).toEqual([]);
});

test("storage that throws (private mode, quota) never breaks the chat", () => {
  const broken = { getItem: () => { throw new Error("denied"); }, setItem: () => { throw new Error("quota"); }, removeItem: () => { throw new Error("denied"); } } as unknown as Storage;
  expect(() => saveThread(broken, done)).not.toThrow();
  expect(loadThread(broken, "navigate")).toEqual([]);
});
