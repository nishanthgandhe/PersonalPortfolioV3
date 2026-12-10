import Image from "next/image";
import InterestPrints from "@/components/about/InterestPrints";
import { getNote, groupedLists, listItems, sectionList } from "@/lib/content/load";
import styles from "../page.module.css";
import about from "./about.module.css";

export const metadata = { title: "About me" };

export default function AboutPage() {
  const note = getNote("about");
  const interests = listItems(getNote("interests").bodyMarkdown);
  const classes = groupedLists(getNote("classes").bodyMarkdown);
  const honors = sectionList(getNote("facts").bodyMarkdown, "Honors");

  return (
    <div className={styles.wide}>
      <h1 className={styles.h1}>About me</h1>

      <section className={about.top} aria-label="Introduction">
        <div className={about.text}>
          {note.intro && <p className={about.intro}>{note.intro}</p>}
          {note.facts.length > 0 && (
            <dl className={about.facts}>
              {note.facts.map((f) => (
                <div key={f.label}>
                  <dt>{f.label}</dt>
                  <dd>{f.value}</dd>
                </div>
              ))}
            </dl>
          )}
        </div>
        <figure className={about.portrait}>
          <Image
            src="/images/portrait.jpg"
            width={960}
            height={1200}
            sizes="(max-width: 820px) 70vw, 300px"
            loading="eager"
            alt="Nishanth smiling in a maroon Texas A&M polo, giving a thumbs up"
          />
          <figcaption>gig &apos;em</figcaption>
        </figure>
      </section>

      {interests.length > 0 && (
        <section className={about.section} aria-labelledby="about-interests">
          <h2 id="about-interests">When I&apos;m not coding</h2>
          <InterestPrints interests={interests} />
        </section>
      )}

      <div className={about.lower}>
        {classes.length > 0 && (
          <section className={about.section} aria-labelledby="about-classes">
            <h2 id="about-classes">Classes I&apos;ve taken</h2>
            <div className={about.groups}>
              {classes.map((g) => (
                <div key={g.group}>
                  <h3>{g.group}</h3>
                  <ul className={about.tags}>
                    {g.items.map((c) => <li key={c}>{c}</li>)}
                  </ul>
                </div>
              ))}
            </div>
          </section>
        )}
        {honors.length > 0 && (
          <section className={about.section} aria-labelledby="about-honors">
            <h2 id="about-honors">Honors</h2>
            <ul className={about.honors}>
              {honors.map((h) => <li key={h}>{h}</li>)}
            </ul>
          </section>
        )}
      </div>
    </div>
  );
}
