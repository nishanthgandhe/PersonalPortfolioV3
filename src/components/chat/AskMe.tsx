"use client";

import { useEffect, useRef } from "react";
import { useChat } from "./ChatProvider";
import ChatThread from "./ChatThread";
import Greeting from "./Greeting";
import styles from "./chat.module.css";

export default function AskMe({ suggestions, intro }: { suggestions: string[]; intro?: string }) {
  const { messages, ask } = useChat();
  const handledQuery = useRef(false);

  // `/?q=...` asks on arrival (links from project pages and other no-JS-friendly entry points).
  useEffect(() => {
    if (handledQuery.current) return;
    handledQuery.current = true;
    const q = new URLSearchParams(window.location.search).get("q");
    if (q) {
      window.history.replaceState(null, "", "/");
      ask(q);
    }
  }, [ask]);

  if (messages.length > 0) return <ChatThread messages={messages} />;

  return (
    <>
      <Greeting intro={intro} />
      <ul className={styles.suggestions} aria-label="Suggested questions">
        {suggestions.map((q) => (
          <li key={q}>
            <button type="button" onClick={() => ask(q)}>
              <span>{q}</span>
              <em aria-hidden="true">→</em>
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}
