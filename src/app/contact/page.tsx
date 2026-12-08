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
              <b>{l.label}</b>
              <span>{display(l.href)}</span>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M7 17 17 7M8 7h9v9" />
              </svg>
            </a>
          </li>
        ))}
      </ul>
    </>
  );
}
