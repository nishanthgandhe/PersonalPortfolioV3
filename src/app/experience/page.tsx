import OpenFromHash from "@/components/experience/OpenFromHash";
import { getJobs } from "@/lib/content/load";
import styles from "../page.module.css";

export const metadata = { title: "Experience" };

export default function ExperiencePage() {
  return (
    <>
      <h1 className={styles.h1}>Experience</h1>
      <div className={styles.jobs}>
        {getJobs().map((j) => (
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
              <div className={`${styles.prose} ${styles.jobBody}`} dangerouslySetInnerHTML={{ __html: j.bodyHtml }} />
            </details>
          </article>
        ))}
      </div>
      <OpenFromHash />
    </>
  );
}
