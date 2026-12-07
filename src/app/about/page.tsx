import Image from "next/image";
import { getNote } from "@/lib/content/load";
import type { NoteName } from "@/lib/content/schema";
import styles from "../page.module.css";
import about from "./about.module.css";

export const metadata = { title: "About me" };

function NoteBody({ name }: { name: NoteName }) {
  const note = getNote(name);
  return note.placeholder ? (
    <p className={styles.soon}>Coming soon.</p>
  ) : (
    <div className={`${styles.prose} ${about[name] ?? ""}`} dangerouslySetInnerHTML={{ __html: note.bodyHtml }} />
  );
}

export default function AboutPage() {
  return (
    <>
      <h1 className={styles.h1}>About me</h1>

      <section className={`${styles.section} ${about.intro}`} aria-labelledby="about-about">
        <div className={about.text}>
          <h2 id="about-about">{getNote("about").title}</h2>
          <NoteBody name="about" />
        </div>
        <Image
          className={about.portrait}
          src="/images/portrait.jpg"
          width={960}
          height={1200}
          sizes="(max-width: 819px) 60vw, 260px"
          loading="eager"
          alt="Nishanth smiling in a maroon Texas A&M polo, giving a thumbs up"
        />
      </section>


      {(["interests", "classes"] as const).map((name) => (
        <section key={name} className={styles.section} aria-labelledby={`about-${name}`}>
          <h2 id={`about-${name}`}>{getNote(name).title}</h2>
          <NoteBody name={name} />
        </section>
      ))}
    </>
  );
}
