import type { MoreProjectView } from "./views";
import styles from "./MoreProjects.module.css";

/** Smaller and hobby projects: one compact row each, linking straight out. */
export default function MoreProjects({ projects }: { projects: MoreProjectView[] }) {
  if (projects.length === 0) return null;
  return (
    <section className={styles.more} aria-labelledby="more-projects">
      <h2 id="more-projects">More projects</h2>
      <p className={styles.lede}>Hackathons, class projects and things I built for fun.</p>
      <ul className={styles.list}>
        {projects.map((p) => {
          const [primary, ...rest] = p.links;
          return (
            <li key={p.slug} id={p.slug} className={styles.item}>
              <div className={styles.head}>
                <h3>
                  {primary ? (
                    <a href={primary.href} target="_blank" rel="noreferrer">{p.title}</a>
                  ) : (
                    p.title
                  )}
                </h3>
                <span className={styles.date}>{p.date}</span>
              </div>
              <p className={styles.summary}>{p.summary}</p>
              <p className={styles.meta}>
                {p.stack.length > 0 && <span>{p.stack.join(" · ")}</span>}
                {rest.map((l) => (
                  <a key={l.href} href={l.href} target="_blank" rel="noreferrer">{l.label}</a>
                ))}
              </p>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
