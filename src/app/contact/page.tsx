import { getNote } from "@/lib/content/load";
import styles from "../page.module.css";

export const metadata = { title: "Contact" };

function display(href: string) {
  return href.replace(/^mailto:/, "").replace(/^https?:\/\/(www\.)?/, "");
}

export default function ContactPage() {
  const { links } = getNote("resume");
  return (
    <>
      <h1 className={styles.h1}>Contact</h1>
      <ul className={styles.contacts}>
        {links.map((l) => (
          <li key={l.href}>
            <a href={l.href} {...(l.href.startsWith("http") ? { target: "_blank", rel: "noreferrer" } : {})}>
              {l.label}
              <span>{display(l.href)}</span>
            </a>
          </li>
        ))}
      </ul>
    </>
  );
}
