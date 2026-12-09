import Link from "next/link";
import { getJobs, getProjects, getResume } from "@/lib/content/load";
import styles from "./resume.module.css";

export const metadata = { title: "Resume" };

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  const id = `resume-${title.toLowerCase()}`;
  return (
    <section className={styles.section} aria-labelledby={id}>
      <h2 id={id}>{title}</h2>
      <div className={styles.entries}>{children}</div>
    </section>
  );
}

function Entry({ title, sub, when, children, ...rest }: {
  title: React.ReactNode; sub?: React.ReactNode; when?: string; children?: React.ReactNode; [k: `data-${string}`]: string;
}) {
  return (
    <div className={styles.entry} {...rest}>
      <div className={styles.entryHead}>
        <h3>{title}</h3>
        {when && <span className={styles.when}>{when}</span>}
      </div>
      {sub && <p className={styles.sub}>{sub}</p>}
      {children}
    </div>
  );
}

export default function ResumePage() {
  const r = getResume();
  const jobs = getJobs().filter((j) => j.resume);
  const bySlug = new Map(getProjects().map((p) => [p.slug, p]));
  const projects = r.projects.map((s) => bySlug.get(s)!);
  const email = r.links.find((l) => l.href.startsWith("mailto:"));

  return (
    <>
      <header className={styles.header}>
        <div>
          <h1 className={styles.h1}>Resume</h1>
          <p className={styles.contact}>
            {[r.location, r.phone].filter(Boolean).join(" · ")}
            {email && <> · <a href={email.href}>{email.href.replace(/^mailto:/, "")}</a></>}
          </p>
        </div>
        <a className={styles.download} href="/resume.pdf" download>
          Download the PDF
        </a>
      </header>

      <Section title="Education">
        {r.education.map((e) => (
          <Entry key={e.school} title={e.school} when={e.date} sub={e.degree}>
            {e.details.length > 0 && <p className={styles.details}>{e.details.join(" · ")}</p>}
          </Entry>
        ))}
      </Section>

      <Section title="Experience">
        {jobs.map((j) => (
          <Entry key={j.slug} data-resume-job={j.slug}
            title={<Link href={`/experience#${j.slug}`}>{j.company}</Link>} sub={j.role} when={`${j.start} – ${j.end}`}>
            <div className={styles.bullets} dangerouslySetInnerHTML={{ __html: j.bodyHtml }} />
          </Entry>
        ))}
      </Section>

      <Section title="Projects">
        {projects.map((p) => (
          <Entry key={p.slug} title={<Link href={`/projects/${p.slug}`}>{p.title}</Link>} when={p.date} sub={p.stack.join(", ")}>
            <p className={styles.summary}>{p.summary}</p>
          </Entry>
        ))}
      </Section>

      <Section title="Skills">
        <dl className={styles.skills}>
          {r.skills.map((s) => (
            <div key={s.label}>
              <dt>{s.label}</dt>
              <dd>{s.items.join(", ")}</dd>
            </div>
          ))}
        </dl>
      </Section>

      <Section title="Certifications">
        <ul className={styles.plainList}>
          {r.certifications.map((c) => <li key={c}>{c}</li>)}
        </ul>
      </Section>

      <Section title="Activities">
        {r.activities.map((a) => (
          <Entry key={a.org} title={a.org} sub={a.role} when={`${a.start} – ${a.end}`}>
            <ul className={styles.bulletList}>
              {a.bullets.map((b) => <li key={b}>{b}</li>)}
            </ul>
          </Entry>
        ))}
      </Section>
    </>
  );
}
