// @vitest-environment node
import { expect, test } from "vitest";
import { FALLBACK_NOTE, NEVER_TEXT, PASSED_TEXT, RATE_LIMIT_TEXT, UNKNOWN_TEXT } from "@/lib/chat/copy";
import { smallTalkReply } from "@/lib/chat/smalltalk";
import { buildPrompt } from "@/lib/llm/prompt";
import { getSuggestedQuestions } from "@/lib/content/load";
import { askFor } from "@/components/experience/ask";

// NishanthLM talks about Nishanth in the third person; "I" is only ever NishanthLM itself.
const firstPersonAsNishanth = /\b(my|mine|myself)\b|\bI (built|worked|took|studied|like|love|graduate|am based|live)\b|\bemail me\b/i;

const SMALL_TALK = ["hi", "how are you?", "thanks!", "ok", "bye", "who are you?", "what can you do?", "are you an AI?", "nice website"];

test("canned replies talk about Nishanth, never as him", () => {
  for (const t of [UNKNOWN_TEXT, NEVER_TEXT, PASSED_TEXT, FALLBACK_NOTE, RATE_LIMIT_TEXT, ...SMALL_TALK.map((q) => smallTalkReply(q)!)]) {
    expect(t, t).not.toMatch(firstPersonAsNishanth);
  }
  for (const t of [UNKNOWN_TEXT, NEVER_TEXT, smallTalkReply("hi")!, smallTalkReply("what can you do?")!, smallTalkReply("bye")!]) {
    expect(t, t).toMatch(/Nishanth|\bhis\b|\bhe\b/);
  }
});

test("the AI is told to answer in the third person, and to retell Nishanth's own answers that way", () => {
  const { system } = buildPrompt({ question: "q", history: [], matches: [] });
  expect(system).toMatch(/third person/);
  expect(system).not.toMatch(/answer as Nishanth, in the first person/);
  expect(system).toMatch(/retold in the third person/i);
});

test("suggested questions and Ask links ask about Nishanth", () => {
  expect(getSuggestedQuestions()).toEqual([
    "How does Heimdall work?", "What did Nishanth build at Capital One?", "How does CryptoPipeline work?", "What does Nishanth do for fun?",
  ]);
  expect(askFor("State Farm")).toBe("What did Nishanth do at State Farm?");
});
