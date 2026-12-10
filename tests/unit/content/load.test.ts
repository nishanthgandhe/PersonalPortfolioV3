import path from "node:path";
import { expect, test } from "vitest";
import { ContentError, getAllDocuments, getJobs, getProjects, getResume, getSuggestedQuestions } from "@/lib/content/load";

const fx = (name: string) => path.join(__dirname, "fixtures", name);
const OK = fx("ok");

test("projects load sorted by order with html and text bodies", () => {
  const ps = getProjects(OK);
  expect(ps.map((p) => p.slug)).toEqual(["alpha", "beta"]);
  expect(ps[0].bodyHtml).toContain("<h2");
  expect(ps[0].bodyText).not.toContain("<");
  expect(ps[1].links).toEqual([]);
  expect(ps[1].placeholder).toBe(false);
});

test("missing required field names the file", () => {
  expect(() => getProjects(fx("missing-title"))).toThrow(/missing-title.*projects.*\.md/);
});

test("duplicate slug fails", () => {
  expect(() => getProjects(fx("dup-slug"))).toThrow(ContentError);
});

test("diagram declared without svg fails", () => {
  expect(() => getProjects(fx("no-svg"))).toThrow(/diagrams/);
});

test("getAllDocuments covers projects, jobs and notes with hrefs", () => {
  const docs = getAllDocuments(OK);
  expect(docs.find((d) => d.id === "project:alpha")?.href).toBe("/projects/alpha");
  expect(docs.find((d) => d.id === "job:acme")?.href).toBe("/experience#acme");
  expect(docs.find((d) => d.id === "note:resume")?.href).toBe("/resume.pdf");
  expect(docs.find((d) => d.id === "note:classes")?.href).toBe("/about");
});

test("suggested questions are a non-empty string list", () => {
  expect(getSuggestedQuestions(OK)).toEqual(["What is Alpha?"]);
});

test("a YAML syntax error names the file", () => {
  expect(() => getProjects(fx("bad-yaml"))).toThrow(/bad-yaml.*broken\.md/);
});

test("placeholder notes are left out of the chat's documents", () => {
  const docs = getAllDocuments(fx("placeholder-notes"));
  expect(docs.find((d) => d.id === "note:about")).toBeUndefined();
  expect(docs.find((d) => d.id === "note:classes")).toBeDefined();
});

test("a job declaring a diagram without its SVG names the file", () => {
  expect(() => getJobs(fx("job-no-svg"))).toThrow(/acme\.md.*public\/diagrams\/acme\.svg/);
});

test("a Resume listing an unknown project names the file", () => {
  expect(() => getResume(fx("bad-resume"))).toThrow(/resume\.md.*nope/);
});

test("list helpers read bullets, a section's bullets, and grouped lists", async () => {
  const { listItems, sectionList, groupedLists } = await import("@/lib/content/load");
  expect(listItems("- a\n- b\n\ntext")).toEqual(["a", "b"]);
  expect(sectionList("## Honors\n- x\n- y\n## Other\n- z", "Honors")).toEqual(["x", "y"]);
  expect(sectionList("## Other\n- z", "Honors")).toEqual([]);
  expect(groupedLists("intro\n### AI\n- ML\n### Security\n- SS\n- CR")).toEqual([
    { group: "AI", items: ["ML"] },
    { group: "Security", items: ["SS", "CR"] },
  ]);
});
