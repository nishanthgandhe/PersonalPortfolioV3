import AskMe from "@/components/chat/AskMe";
import styles from "./page.module.css";
import { getNote, getSuggestedQuestions } from "@/lib/content/load";

export default function Home() {
  return (
    <div className={styles.narrow}>
      <AskMe suggestions={getSuggestedQuestions()} intro={getNote("resume").intro} />
    </div>
  );
}
