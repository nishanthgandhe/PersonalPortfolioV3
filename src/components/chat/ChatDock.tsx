"use client";

import { useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { MAX_QUESTION_LENGTH } from "@/lib/chat/protocol";
import { useChat } from "./ChatProvider";
import styles from "./chat.module.css";

export default function ChatDock() {
  const { ask, streaming } = useChat();
  const [value, setValue] = useState("");
  const ref = useRef<HTMLTextAreaElement>(null);
  const tooLong = value.length > MAX_QUESTION_LENGTH;
  const canSend = value.trim().length > 0 && !tooLong && !streaming;

  function grow() {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }

  function send(e?: FormEvent) {
    e?.preventDefault();
    if (!canSend) return;
    ask(value);
    setValue("");
    requestAnimationFrame(grow);
  }

  function onKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      send();
    }
  }

  return (
    <section className={styles.dock} aria-label="Chat">
      <form className={styles.box} onSubmit={send}>
        <textarea
          ref={ref}
          rows={1}
          value={value}
          onChange={(e) => { setValue(e.target.value); grow(); }}
          onKeyDown={onKeyDown}
          placeholder="Ask about my projects, my work, or anything else"
          aria-label="Ask about my projects, my work, or anything else"
          aria-describedby="chat-hint"
        />
        <div className={styles.row}>
          <span id="chat-hint" className={styles.hint}>
            {value.length > MAX_QUESTION_LENGTH - 100 ? (
              <span className={tooLong ? styles.over : undefined}>{value.length}/{MAX_QUESTION_LENGTH}</span>
            ) : (
              "Answers come from my resume, project write-ups and notes"
            )}
          </span>
          <button type="submit" className={styles.send} disabled={!canSend} aria-label="Send">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M12 19V5M5 12l7-7 7 7" />
            </svg>
          </button>
        </div>
      </form>
    </section>
  );
}
