"use client";

import { useEffect, useRef } from "react";
import AssistantMessage from "./AssistantMessage";
import type { ChatMessage } from "./ChatProvider";
import styles from "./chat.module.css";

function nearBottom() {
  return window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 160;
}

export default function ChatThread({ messages }: { messages: ChatMessage[] }) {
  const stick = useRef(true);
  const count = useRef(messages.length);

  useEffect(() => {
    const onScroll = () => { stick.current = nearBottom(); };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    const asked = messages.length > count.current;
    count.current = messages.length;
    // Follow the answer only if the visitor just asked or is already reading at the bottom.
    if (asked || stick.current) {
      window.scrollTo({ top: document.documentElement.scrollHeight });
      stick.current = true;
    }
  }, [messages]);

  const last = messages[messages.length - 1];
  const busy = last?.role === "assistant" && last.state === "streaming";

  // Screen readers announce new turns, and hold the answer until it has finished streaming.
  return (
    <section className={styles.thread} aria-label="Conversation" aria-live="polite" aria-busy={busy}>
      {messages.map((m) =>
        m.role === "user" ? (
          <div key={m.id} className={styles.user}><div>{m.text}</div></div>
        ) : (
          <AssistantMessage key={m.id} message={m} />
        ),
      )}
    </section>
  );
}
