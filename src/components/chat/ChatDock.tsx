"use client";

import { useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { useIntro } from "@/components/intro/useIntro";
import { MAX_QUESTION_LENGTH } from "@/lib/chat/protocol";
import { useChat } from "./ChatProvider";
import styles from "./chat.module.css";

/** `ownerLoop`: unanswered questions about Nishanth are passed to him, so visitors are told. */
export default function ChatDock({ ownerLoop = false }: { ownerLoop?: boolean }) {
  const { ask, streaming } = useChat();
  const [value, setValue] = useState("");
  const ref = useRef<HTMLTextAreaElement>(null);
  const boxRef = useRef<HTMLFormElement>(null);
  const intro = useIntro(boxRef);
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
      {/* Cloudflare Turnstile shows a challenge here only if it can't confirm a visitor invisibly. */}
      <div data-turnstile className={styles.turnstile} />
      <form ref={boxRef} className={styles.box} onSubmit={send} data-intro-live={intro.typed && !intro.leaving ? "true" : undefined}
        data-intro-leaving={intro.leaving ? "true" : undefined}>
        {intro.typed !== null && (
          <span className={styles.introTyped} data-intro-typed aria-hidden="true">
            {intro.typed}
            {!intro.sent && <span className={styles.introCaret} />}
          </span>
        )}
        <input data-hp name="website" type="text" tabIndex={-1} autoComplete="off" aria-hidden="true" className={styles.hp} defaultValue="" />
        <textarea
          ref={ref}
          rows={1}
          value={value}
          onChange={(e) => { setValue(e.target.value); grow(); }}
          onKeyDown={onKeyDown}
          placeholder="Ask about Nishanth's projects, work or interests"
          aria-label="Ask NishanthLM about Nishanth's projects, work, or anything else"
          aria-describedby="chat-hint"
        />
        <div className={styles.row}>
          <span id="chat-hint" className={styles.hint}>
            {value.length > MAX_QUESTION_LENGTH - 100 ? (
              <span className={tooLong ? styles.over : undefined}>{value.length}/{MAX_QUESTION_LENGTH}</span>
            ) : ownerLoop ? (
              <><b className={styles.who}>NishanthLM</b> · questions it can&apos;t answer go to Nishanth</>
            ) : (
              <><b className={styles.who}>NishanthLM</b> · answers from Nishanth&apos;s resume, write-ups and notes</>
            )}
          </span>
          <button type="submit" className={styles.send} disabled={!canSend} aria-label="Send"
            data-intro-press={intro.pressed ? "true" : undefined}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M12 19V5M5 12l7-7 7 7" />
            </svg>
          </button>
        </div>
      </form>
    </section>
  );
}
