import { expect, test } from "vitest";
import { getAllDocuments, getJobs, getNote, getProjects, getResume, getSuggestedQuestions } from "@/lib/content/load";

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

test("Resume note carries contact links and a summary", () => {
  const r = getNote("resume");
  expect(r.summary).toBeTruthy();
  expect(r.links.map((l) => l.label)).toEqual(expect.arrayContaining(["GitHub", "LinkedIn", "Email"]));
});

test("Resume note carries the display name separately from the note's file name", () => {
  const r = getNote("resume");
  expect(r.name).toBe("resume");
  expect(r.fullName).toBe("Nishanth Gandhe");
});

test("structured Resume has education, skills, certifications, activities and the PDF's projects", () => {
  const r = getResume();
  expect(r.education[0]).toMatchObject({ school: "Texas A&M University", date: "May 2027" });
  expect(r.skills.map((s) => s.label)).toEqual(["Languages", "Frameworks", "Tools"]);
  expect(r.certifications.length).toBe(5);
  expect(r.activities[0].org).toBe("Aggie Data Science Club");
  expect(r.projects).toEqual(["clinical-nlp", "southwest-baggage", "cryptopipeline"]);
});

test("the chat's Resume document includes the structured Resume", () => {
  const doc = getAllDocuments().find((d) => d.id === "note:resume")!;
  expect(doc.text).toMatch(/Texas A&M University/);
  expect(doc.text).toMatch(/Languages: Java/);
  expect(doc.text).toMatch(/ISC² Introduction to Cybersecurity/);
  expect(doc.text).toMatch(/214-686-8162/);
});
