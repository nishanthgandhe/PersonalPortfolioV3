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
            <p className={styles.when}>{j.start} – {j.end}</p>
            <div className={styles.prose}>
              <h2>{j.company}</h2>
              <p className={styles.role}>{j.role}</p>
              <div dangerouslySetInnerHTML={{ __html: j.bodyHtml }} />
            </div>
          </article>
        ))}
      </div>
    </>
  );
}
