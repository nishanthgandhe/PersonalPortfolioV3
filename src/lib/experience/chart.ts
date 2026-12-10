/** Geometry for the Experience career chart: one bar per role on a month axis. */

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

/** "Jun 2026" → year*12 + month; "Present" → now's month; anything else → null. */
export function monthIndex(label: string, now: Date): number | null {
  const s = label.trim().toLowerCase();
  if (s === "present") return now.getFullYear() * 12 + now.getMonth();
  const m = /^([a-z]{3})[a-z]*\.?\s+(\d{4})$/.exec(s);
  if (!m) return null;
  const month = MONTHS.indexOf(m[1]);
  return month < 0 ? null : Number(m[2]) * 12 + month;
}

export type ChartJob = { slug: string; company: string; section: "work" | "leadership"; start: string; end: string };

export type ChartBar = {
  slug: string;
  company: string;
  section: "work" | "leadership";
  /** Percent of the axis. */
  left: number;
  width: number;
  row: number;
  /** Bars that reach the right edge carry their label on the left. */
  labelBefore: boolean;
  /** Space beside the bar on the label's side, as a multiple of the bar's width (lets CSS wrap the label to fit). */
  labelRoom: number;
};

export type CareerChart = { years: { year: number; left: number }[]; bars: ChartBar[] };

export function careerChart(jobs: ChartJob[], now: Date): CareerChart {
  const parsed = jobs
    .map((j) => ({ j, s: monthIndex(j.start, now), e: monthIndex(j.end, now) }))
    .filter((p): p is { j: ChartJob; s: number; e: number } => p.s !== null && p.e !== null)
    .map((p) => ({ ...p, e: Math.max(p.e, p.s) }));
  if (parsed.length === 0) return { years: [], bars: [] };

  const firstYear = Math.floor(Math.min(...parsed.map((p) => p.s)) / 12);
  // Expected end dates and incoming roles can sit past this year; the axis grows to keep every bar on it.
  const lastYear = Math.max(now.getFullYear(), ...parsed.map((p) => Math.floor(p.e / 12)));
  const start = firstYear * 12;
  const span = (lastYear - firstYear + 1) * 12;
  const pct = (m: number) => ((m - start) / span) * 100;

  const years = Array.from({ length: lastYear - firstYear + 1 }, (_, i) => ({ year: firstYear + i, left: pct((firstYear + i) * 12) }));
  const order = (section: "work" | "leadership") => parsed.filter((p) => p.j.section === section).sort((a, b) => b.s - a.s);
  const bars = [...order("work"), ...order("leadership")].map(({ j, s, e }, row) => {
    const left = pct(s);
    const width = pct(e + 1) - left;
    const labelBefore = left + width > 72 && left > 30;
    const labelRoom = (labelBefore ? left : 100 - left - width) / width;
    return { slug: j.slug, company: j.company, section: j.section, left, width, row, labelBefore, labelRoom };
  });
  return { years, bars };
}
