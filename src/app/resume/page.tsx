import { getNote } from "@/lib/content/load";
import styles from "../page.module.css";

export const metadata = { title: "Résumé" };

export default function ResumePage() {
  const resume = getNote("resume");
  return (
    <>
      <h1 className={styles.h1}>Résumé</h1>
      <a className={styles.download} href="/resume.pdf" download>
        Download the PDF
      </a>
      <div className={styles.prose} dangerouslySetInnerHTML={{ __html: resume.bodyHtml }} />
    </>
  );
}
