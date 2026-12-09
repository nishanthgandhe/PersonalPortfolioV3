// @vitest-environment node
import { expect, test } from "vitest";
import { OWNER_MARKER, stripMarker } from "@/lib/owner/marker";

async function* from(parts: string[]) { for (const p of parts) yield p; }
async function run(parts: string[]) {
  const s = stripMarker(from(parts));
  let out = "";
  for await (const t of s.tokens) out += t;
  return { out, marked: s.marked() };
}

test("the marker is $OWNER_MARKER", () => expect(OWNER_MARKER).toBe("⟦ask-owner⟧"));

test("a marker split across tokens is removed and noticed", async () => {
  expect(await run(["I don't know.", " ⟦ask", "-own", "er⟧"])).toEqual({ out: "I don't know.", marked: true });
});

test("every occurrence is removed", async () => {
  expect(await run(["A ⟦ask-owner⟧ B", " ⟦ask-owner⟧"])).toEqual({ out: "A  B", marked: true });
});

test("a bracket that isn't the marker is shown as is", async () => {
  expect(await run(["a ⟦b⟧ c"])).toEqual({ out: "a ⟦b⟧ c", marked: false });
  expect(await run(["ends with ⟦ask"])).toEqual({ out: "ends with ⟦ask", marked: false });
});

test("text without a marker passes through unchanged", async () => {
  expect(await run(["Hello ", "there."])).toEqual({ out: "Hello there.", marked: false });
});

test("whitespace left behind by the marker at the end is trimmed", async () => {
  expect(await run(["I don't know that.\n\n", "⟦ask-owner⟧", "\n  "])).toEqual({ out: "I don't know that.", marked: true });
});
