// @vitest-environment node
import { expect, test } from "vitest";
import { smallTalkReply } from "@/lib/chat/smalltalk";

test.each([
  "hi", "Hi!", "hello", "hey there", "howdy", "good morning", "how are you?", "how's it going", "thanks!", "thank you so much",
  "cool, thanks", "ok", "bye", "see ya", "who are you?", "what can you do?", "are you an AI?", "is this really Nishanth?",
  "nice website", "cool site!",
])("%s → a friendly canned reply", (q) => {
  const r = smallTalkReply(q);
  expect(r).toBeTruthy();
  expect(r).not.toMatch(/don't know/i);
});

test.each(["hi, what's your GPA?", "How does Heimdall work?", "thanks, and what did you do at State Farm?", "who are you working for?", "What are your salary expectations?"])(
  "%s → not small talk (it has a real question)", (q) => {
    expect(smallTalkReply(q)).toBeUndefined();
  });

test("asking whether it's an AI gets an honest answer", () => {
  expect(smallTalkReply("are you an AI?")).toMatch(/AI|assistant/);
  expect(smallTalkReply("is this really Nishanth?")).toMatch(/AI|assistant/);
});

test("the chat introduces itself as NishanthLM, and is honest that it's an AI", () => {
  for (const q of ["hi", "who are you?", "are you an AI?", "what is this"]) expect(smallTalkReply(q)).toMatch(/NishanthLM/);
  expect(smallTalkReply("is this really Nishanth?")).toMatch(/AI|assistant/);
});

test("no canned reply points to the Contact tab, which no longer exists", () => {
  for (const q of ["bye", "are you an AI?", "is this really Nishanth?", "who are you?"]) expect(smallTalkReply(q)).not.toMatch(/Contact tab/i);
});
