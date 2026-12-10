// @vitest-environment node
import { expect, test } from "vitest";
import { getPassages, MAX_PASSAGE_CHARS } from "@/lib/rag/passages";

test("a project splits at its headings, after an overview passage", () => {
  const h = getPassages().filter((p) => p.sourceId === "project:heimdall");
  expect(h[0].heading).toBe("Overview");
  expect(h.map((p) => p.heading)).toEqual(expect.arrayContaining(["The problem", "What I built", "Results"]));
  expect(h.every((p) => p.text.startsWith("Heimdall — "))).toBe(true);
  expect(h[0].text).toMatch(/SHA-256/); // stack is in the overview
  expect(h.every((p) => p.href === "/projects/heimdall")).toBe(true);
});

test("passages stay under the size cap and ids are unique and stable", () => {
  const a = getPassages();
  const b = getPassages();
  expect(MAX_PASSAGE_CHARS).toBe(1200);
  expect(a.every((p) => p.text.length <= 1200)).toBe(true);
  expect(new Set(a.map((p) => p.id)).size).toBe(a.length);
  expect(a.map((p) => p.id)).toEqual(b.map((p) => p.id));
});

test("the facts note is searchable now it's written; More projects keep their anchor link", () => {
  const all = getPassages();
  expect(all.some((p) => p.sourceId === "note:facts" && /Telugu/.test(p.text))).toBe(true);
  expect(all.find((p) => p.sourceId === "project:guess-who")?.href).toBe("/projects#guess-who");
});

test("the Resume becomes passages that include skills", () => {
  const r = getPassages().filter((p) => p.sourceId === "note:resume");
  expect(r.length).toBeGreaterThan(1);
  expect(r.some((p) => /Languages/.test(p.text))).toBe(true);
  expect(r.every((p) => p.href === "/resume.pdf")).toBe(true);
});

test("a short note stays one passage with its subheadings as labels; jobs open with role and dates", () => {
  const classes = getPassages().filter((p) => p.sourceId === "note:classes");
  expect(classes).toHaveLength(1);
  expect(classes[0].text).toMatch(/AI and data:[\s\S]*Machine Learning/);
  expect(classes[0].text).toMatch(/Foundations:[\s\S]*Linear Algebra/);
  expect(classes[0].text).toMatch(/Security:[\s\S]*Software Security/);
  const c1 = getPassages().find((p) => p.sourceId === "job:capital-one")!;
  expect(c1.heading).toBe("Overview");
  expect(c1.text).toMatch(/Software Engineering Intern at Capital One/);
});

test("the contact passage is written as sentences a question can find", () => {
  const c = getPassages().find((p) => p.id === "note:resume#about-and-contact-0")!;
  expect(c.text).toMatch(/You can contact me by email at nishanth\.gandhe@gmail\.com/);
  expect(c.text).toMatch(/by phone at 214-686-8162/);
  expect(c.text).toMatch(/I'm based in /);
  expect(c.text).toMatch(/My LinkedIn is https:\/\/www\.linkedin\.com\/in\/nishanthgandhe/);
});

test("each way to reach me is its own small passage that links to itself", async () => {
  const { getResume } = await import("@/lib/content/load");
  const r = getResume();
  const c = getPassages().filter((p) => p.sourceId === "note:contact");
  expect(c.map((p) => p.heading)).toEqual(["Email", "Phone", "LinkedIn", "GitHub", "Location"]);
  expect(c.every((p) => p.title === `Contact: ${p.heading}` && p.text.length < 200)).toBe(true);
  const href = (t: string) => c.find((p) => p.heading === t)!.href;
  expect(href("Email")).toMatch(/^mailto:/);
  expect(href("LinkedIn")).toMatch(/linkedin\.com/);
  expect(href("GitHub")).toMatch(/github\.com/);
  expect(href("Phone")).toBe("/about");
  expect(href("Location")).toBe("/about");
  const email = r.links.find((l) => l.href.startsWith("mailto:"))!.href.slice(7);
  expect(c[0].text).toContain(email);
  expect(c[1].text).toContain(r.phone!);
  expect(c[4].text).toContain(r.location!);
});
