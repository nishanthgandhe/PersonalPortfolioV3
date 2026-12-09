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

test("placeholder notes are left out; More projects keep their anchor link", () => {
  const all = getPassages();
  expect(all.some((p) => p.sourceId === "note:facts")).toBe(false);
  expect(all.find((p) => p.sourceId === "project:guess-who")?.href).toBe("/projects#guess-who");
});

test("the Resume becomes passages that include skills", () => {
  const r = getPassages().filter((p) => p.sourceId === "note:resume");
  expect(r.length).toBeGreaterThan(1);
  expect(r.some((p) => /Languages/.test(p.text))).toBe(true);
  expect(r.every((p) => p.href === "/resume")).toBe(true);
});

test("notes split at their subheadings, and jobs open with role and dates", () => {
  const classes = getPassages().filter((p) => p.sourceId === "note:classes");
  expect(classes.map((p) => p.heading)).toEqual(expect.arrayContaining(["AI and data", "Foundations"]));
  const c1 = getPassages().find((p) => p.sourceId === "job:capital-one")!;
  expect(c1.heading).toBe("Overview");
  expect(c1.text).toMatch(/Software Engineering Intern at Capital One/);
});
