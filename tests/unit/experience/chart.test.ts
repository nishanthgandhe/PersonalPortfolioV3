import { expect, test } from "vitest";
import { careerChart, monthIndex } from "@/lib/experience/chart";

const now = new Date(2026, 11, 9);
const job = (slug: string, start: string, end: string, section: "work" | "leadership" = "work") => ({ slug, company: slug, section, start, end });

const JOBS = [
  job("capital-one", "Jun 2026", "Aug 2026"),
  job("cyber", "Dec 2023", "Present"),
  job("mathnasium", "Apr 2022", "May 2023"),
  job("state-farm", "May 2025", "Aug 2025"),
  job("adsc", "Jan 2025", "Present", "leadership"),
  job("live-labs", "Sep 2023", "May 2024", "leadership"),
];

test("monthIndex reads 'Mon YYYY' and Present, and rejects anything else", () => {
  expect(monthIndex("Jun 2026", now)).toBe(2026 * 12 + 5);
  expect(monthIndex("Present", now)).toBe(2026 * 12 + 11);
  expect(monthIndex("someday", now)).toBeNull();
});

test("the axis runs from January of the first start year through this year", () => {
  const { years } = careerChart(JOBS, now);
  expect(years.map((y) => y.year)).toEqual([2022, 2023, 2024, 2025, 2026]);
  expect(years[0].left).toBe(0);
  expect(years[1].left).toBeCloseTo(20, 5);
});

test("every bar has width; Present runs to the end of the axis", () => {
  const { bars } = careerChart(JOBS, now);
  const by = (s: string) => bars.find((b) => b.slug === s)!;
  expect(by("capital-one").width).toBeGreaterThan(0);
  expect(by("cyber").left + by("cyber").width).toBeCloseTo(100, 1);
});

test("a role starting and ending in the same month is one month wide", () => {
  const { bars } = careerChart([job("a", "Apr 2022", "May 2022"), job("one", "Dec 2026", "Dec 2026")], now);
  expect(bars.find((b) => b.slug === "one")!.width).toBeCloseTo(100 / 60, 2);
});

test("work rows come first, newest start first, then leadership", () => {
  const { bars } = careerChart(JOBS, now);
  const ordered = [...bars].sort((a, b) => a.row - b.row).map((b) => b.slug);
  expect(ordered).toEqual(["capital-one", "state-farm", "cyber", "mathnasium", "adsc", "live-labs"]);
});

test("labels go before bars that reach the right edge", () => {
  const { bars } = careerChart(JOBS, now);
  expect(bars.find((b) => b.slug === "cyber")!.labelBefore).toBe(true);
  expect(bars.find((b) => b.slug === "capital-one")!.labelBefore).toBe(true);
  expect(bars.find((b) => b.slug === "mathnasium")!.labelBefore).toBe(false);
});

test("roles with unreadable dates are left out", () => {
  const { bars } = careerChart([...JOBS, job("bad", "soon", "later")], now);
  expect(bars.some((b) => b.slug === "bad")).toBe(false);
});

test("roles that end or start after this year extend the axis instead of falling off it", () => {
  const { years, bars } = careerChart([job("a", "Apr 2022", "May 2023"), job("grad", "Aug 2023", "May 2027"), job("next", "Jul 2027", "Present")], now);
  expect(years.at(-1)!.year).toBe(2027);
  for (const b of bars) {
    expect(b.left).toBeGreaterThanOrEqual(0);
    expect(b.left + b.width).toBeLessThanOrEqual(100.0001);
    expect(b.width).toBeGreaterThan(0);
  }
});

test("each bar says how much room its label has beside it, as a multiple of the bar's width", () => {
  const { bars } = careerChart(JOBS, now);
  for (const b of bars) {
    const room = b.labelBefore ? b.left : 100 - b.left - b.width;
    expect(b.labelRoom).toBeCloseTo(room / b.width, 5);
  }
});
