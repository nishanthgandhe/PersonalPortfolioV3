import BlueprintSheet from "@/components/diagram/BlueprintSheet";
import OpenFromHash from "@/components/experience/OpenFromHash";
import { getDiagramSvg, getJobs } from "@/lib/content/load";
import styles from "../page.module.css";

export const metadata = { title: "Experience" };

export default function ExperiencePage() {
  return (
    <>
      <h1 className={styles.h1}>Experience</h1>
      <div className={styles.jobs}>
        {getJobs().map((j) => {
          const svg = j.diagram ? getDiagramSvg(j.slug) : undefined;
          return (
          <article key={j.slug} id={j.slug} className={styles.job}>
            <details>
              <summary className={styles.jobSummary}>
                <span className={styles.when}>{j.start} – {j.end}</span>
                <span className={styles.jobHead}>
                  <h2>{j.company}</h2>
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
        })}
      </div>
      <OpenFromHash />
    </>
  );
}
