// @vitest-environment node
import { expect, test } from "vitest";
import { answerModal, customId, escapeForDiscord, parseCustomId, pingMessage } from "@/lib/discord/messages";
import type { OwnerQuestion } from "@/lib/owner/store";

const id = "3f2b6c1e-8a4d-4f2a-9b1c-2d3e4f5a6b7c";
const q = (over: Partial<OwnerQuestion> = {}): OwnerQuestion =>
  ({ id, question: "What's your favorite movie?", context: null, count: 1, status: "waiting", channelId: null, messageId: null, answer: null, createdAt: "", ...over });
const ids = (m: { components: unknown[] }) => JSON.stringify(m.components).match(/oq:[a-z]+:[0-9a-f-]+/g) ?? [];

test("custom ids round-trip, and junk doesn't parse", () => {
  expect(parseCustomId(customId("never", id))).toEqual({ action: "never", id });
  for (const junk of ["", "oq:never", "oq:delete:" + id, "xx:never:" + id, "oq:never:not-a-uuid"]) expect(parseCustomId(junk)).toBeNull();
});

test("a ping offers Answer, Don't share and Ignore for its question", () => {
  const m = pingMessage(q());
  expect(ids(m)).toEqual([customId("answer", id), customId("never", id), customId("ignore", id)]);
  expect(m.content).toContain("What's your favorite movie?");
  expect(m.allowed_mentions.parse).toEqual([]);
  expect(m.flags).toBe(4);
});

test("hostile question text is inert and fits Discord's limit", () => {
  const evil = "@everyone <@123> **hi** [x](https://evil.test)\n" + "a".repeat(500);
  const m = pingMessage(q({ question: evil, context: "@here **ctx**", count: 3 }));
  expect(m.content.length).toBeLessThanOrEqual(2000);
  expect(m.content).not.toMatch(/(^|[^​])@everyone|(^|[^​])@here/);
  expect(m.content).not.toMatch(/<@/);
  const visitorLines = m.content.split("\n").filter((l) => l.startsWith("> ") || l.startsWith("-# after"));
  for (const l of visitorLines) {
    expect(l).not.toMatch(/(?<!\\)\*\*/);
    expect(l).not.toMatch(/(?<!\\)\]\(/);
  }
  expect(visitorLines).toHaveLength(2);
  expect(m.content).toContain("asked 3 times");
  expect(escapeForDiscord("a\nb")).toBe("a b");
});

test("the answer form is capped at 1500 characters and can be prefilled", () => {
  const modal = answerModal(q(), "old answer");
  const input = JSON.stringify(modal);
  expect(input).toContain('"max_length":1500');
  expect(input).toContain('"value":"old answer"');
  expect(input).toContain(customId("modal", id));
  expect((modal as { title: string }).title.length).toBeLessThanOrEqual(45);
});

const loneSurrogate = /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/;
test("clipping never splits an emoji, and the form label is one line", () => {
  const m = pingMessage(q({ context: "a".repeat(298) + "😀😀😀" }));
  expect(loneSurrogate.test(m.content)).toBe(false);
  const label = (answerModal(q({ question: "Line one\nline two " + "b".repeat(24) + "😀😀😀" })).components[0] as { components: { label: string }[] }).components[0].label;
  expect(label).not.toContain("\n");
  expect(loneSurrogate.test(label)).toBe(false);
  expect([...label].length).toBeLessThanOrEqual(45);
});
