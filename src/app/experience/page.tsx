import ExperienceExplorer, { type JobView } from "@/components/experience/ExperienceExplorer";
import { getDiagramSvg, getJobs } from "@/lib/content/load";
import { careerChart, type ChartJob } from "@/lib/experience/chart";
import styles from "../page.module.css";

export const metadata = { title: "Experience" };

// "Present" ends at the month the page was built: the page is prerendered, so the time read is cached with it.
async function chartAtBuild(jobs: ChartJob[]) {
  "use cache";
  return careerChart(jobs, new Date());
}

export default async function ExperiencePage() {
  const jobs: JobView[] = getJobs().map((j) => {
    const svg = j.diagram ? getDiagramSvg(j.slug) : undefined;
    return {
      slug: j.slug, company: j.company, role: j.role, start: j.start, end: j.end, section: j.section, summary: j.summary, bodyHtml: j.bodyHtml,
      diagram: j.diagram && svg ? { svg, title: j.diagram.title ?? j.company, label: j.diagram.label ?? "Internship", figure: j.diagram.figure, date: j.diagram.date ?? j.start, caption: j.diagram.caption } : undefined,
    };
  });
  const chart = await chartAtBuild(jobs.map(({ slug, company, section, start, end }) => ({ slug, company, section, start, end })));
  return (
    <div className={styles.wide}>
      <h1 className={styles.h1}>Experience</h1>
      <p className={styles.eyebrow}>{chart.years[0]?.year ?? new Date().getFullYear()} – now · pick a role on the chart or the list</p>
      <ExperienceExplorer jobs={jobs} chart={chart} />
    </div>
  );
}
