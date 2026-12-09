import BlueprintSheet from "@/components/diagram/BlueprintSheet";
import OpenFromHash from "@/components/experience/OpenFromHash";
import { getDiagramSvg, getJobs } from "@/lib/content/load";
import type { Job } from "@/lib/content/schema";
import styles from "../page.module.css";

export const metadata = { title: "Experience" };

function JobEntry({ job: j, heading: H }: { job: Job; heading: "h2" | "h3" }) {
  const svg = j.diagram ? getDiagramSvg(j.slug) : undefined;
  return (
    <article id={j.slug} className={styles.job}>
      <details>
        <summary className={styles.jobSummary}>
          <span className={styles.when}>{j.start} – {j.end}</span>
          <span className={styles.jobHead}>
            <H>{j.company}</H>
            <span className={styles.role}>{j.role}</span>
            <span className={styles.oneLine}>{j.summary}</span>
          </span>
          <span className={styles.chevron} aria-hidden="true" />
        </summary>
        <div className={styles.jobBody}>
          <div className={styles.prose} dangerouslySetInnerHTML={{ __html: j.bodyHtml }} />
          {j.diagram && svg && (
            <div className={styles.jobFigure}>
              <BlueprintSheet svg={svg} title={j.diagram.title ?? j.company} label={j.diagram.label ?? "Internship"}
                figure={j.diagram.figure} date={j.diagram.date ?? j.start} caption={j.diagram.caption} />
            </div>
          )}
        </div>
      </details>
    </article>
  );
}

export default function ExperiencePage() {
  const jobs = getJobs();
  const work = jobs.filter((j) => j.section === "work");
  const leadership = jobs.filter((j) => j.section === "leadership");
  return (
    <>
      <h1 className={styles.h1}>Experience</h1>
      <div className={styles.jobs}>
        {work.map((j) => <JobEntry key={j.slug} job={j} heading="h2" />)}
      </div>
      {leadership.length > 0 && (
        <section aria-labelledby="leadership" className={styles.jobSection}>
          <h2 id="leadership" className={styles.sectionHead}>Leadership and research</h2>
          <div className={styles.jobs}>
            {leadership.map((j) => <JobEntry key={j.slug} job={j} heading="h3" />)}
          </div>
        </section>
      )}
      <OpenFromHash />
    </>
  );
}
