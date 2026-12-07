import { getNote } from "@/lib/content/load";
import type { NoteName } from "@/lib/content/schema";
import styles from "../page.module.css";

export const metadata = { title: "About me" };

const SECTIONS: NoteName[] = ["about", "interests", "classes", "facts"];

export default function AboutPage() {
  return (
    <>
      <h1 className={styles.h1}>About me</h1>
      {SECTIONS.map((name) => {
        const note = getNote(name);
        return (
          <section key={name} className={styles.section} aria-labelledby={`about-${name}`}>
            <h2 id={`about-${name}`}>{note.title}</h2>
            {note.placeholder ? (
              <p className={styles.soon}>Coming soon.</p>
            ) : (
              <div className={styles.prose} dangerouslySetInnerHTML={{ __html: note.bodyHtml }} />
            )}
          </section>
        );
      })}
    </>
  );
}
