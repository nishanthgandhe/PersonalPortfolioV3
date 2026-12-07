import { expect, test } from "vitest";
import { getJobs, getNote, getProjects, getSuggestedQuestions } from "@/lib/content/load";

test("real content validates", () => {
  expect(getProjects().length).toBe(10);
  expect(getJobs().length).toBe(6);
  for (const n of ["resume", "about", "classes", "interests", "facts"] as const) expect(getNote(n).title).toBeTruthy();
  expect(getSuggestedQuestions().length).toBeGreaterThanOrEqual(4);
});

test("featured projects are the six from the spec, in order", () => {
  expect(getProjects().filter((p) => p.featured).map((p) => p.slug)).toEqual(
    ["heimdall", "capital-one-mdl", "cryptopipeline", "clinical-nlp", "unisim-mcp", "stellar-fingerprints"]);
});

test("diagrams exist for exactly the three launch projects", () => {
  expect(getProjects().filter((p) => p.diagram).map((p) => p.slug).sort()).toEqual(["capital-one-mdl", "cryptopipeline", "heimdall"]);
});

test("owner-only notes are marked placeholder until written", () => {
  for (const n of ["about", "classes", "interests", "facts"] as const) expect(getNote(n).placeholder).toBe(true);
});

test("résumé note carries contact links and a summary", () => {
  const r = getNote("resume");
  expect(r.summary).toBeTruthy();
  expect(r.links.map((l) => l.label)).toEqual(expect.arrayContaining(["GitHub", "LinkedIn", "Email"]));
});
