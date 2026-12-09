import AskMe from "@/components/chat/AskMe";
import { getNote, getSuggestedQuestions } from "@/lib/content/load";

export default function Home() {
  return <AskMe suggestions={getSuggestedQuestions()} intro={getNote("resume").intro} />;
}
