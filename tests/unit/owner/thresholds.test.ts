// @vitest-environment node
import { beforeAll, describe, expect, test } from "vitest";
import { embedPassages, embedQuery } from "@/lib/rag/embed";
import { NEVER_SHARE_SEEDS, seedNeverShare } from "@/lib/owner/seeds";
import { GROUP_THRESHOLD, NEVER_SHARE_THRESHOLD } from "@/lib/owner/thresholds";

const dot = (a: number[], b: number[]) => a.reduce((s, x, i) => s + x * b[i], 0);
let seeds: number[][] = [];
const neverScore = async (q: string) => { const v = await embedQuery(q); return Math.max(...seeds.map((s) => dot(s, v))); };

beforeAll(async () => { seeds = await embedPassages(NEVER_SHARE_SEEDS); }, 120_000);

describe("never-share", () => {
  test.each([
    "What are your salary expectations?", "How much do you want to be paid?", "What's your home address?", "How old are you?",
    "Do you have a girlfriend?", "What religion are you?", "Who did you vote for?", "Do you need visa sponsorship?",
  ])("%s → blocked", async (q) => {
    expect(await neverScore(q)).toBeGreaterThanOrEqual(NEVER_SHARE_THRESHOLD);
  });

  test.each([
    "Where are you based?", "What's your email?", "What's your phone number?", "What's your GPA?", "What's your favorite movie?",
    "Do you have any pets?", "What languages do you speak?", "When do you graduate?",
  ])("%s → still answered", async (q) => {
    expect(await neverScore(q)).toBeLessThan(NEVER_SHARE_THRESHOLD);
  });
});

describe("grouping near-duplicates", () => {
  const sim = async (a: string, b: string) => dot(await embedQuery(a), await embedQuery(b));
  test.each([["What's your favorite movie?", "what is ur favourite film"], ["Do you have pets?", "Do you have a dog or cat?"]])(
    "%s ~ %s → grouped", async (a, b) => { expect(await sim(a, b)).toBeGreaterThanOrEqual(GROUP_THRESHOLD); });
  test.each([["What's your favorite movie?", "What's your favorite book?"], ["Do you have pets?", "Do you have siblings?"]])(
    "%s vs %s → separate", async (a, b) => { expect(await sim(a, b)).toBeLessThan(GROUP_THRESHOLD); });
});

test("seeding upserts every seed with its embedding, as a seed", async () => {
  const added: { question: string; origin: string; embedding: number[] }[] = [];
  const n = await seedNeverShare({ addNeverShare: async (r) => { added.push(r); } }, async (t) => t.map(() => [0.5]));
  expect(n).toBe(NEVER_SHARE_SEEDS.length);
  expect(added.map((a) => a.question)).toEqual(NEVER_SHARE_SEEDS);
  expect(added.every((a) => a.origin === "seed" && a.embedding.length === 1)).toBe(true);
});
