"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { useChat } from "@/components/chat/ChatProvider";
import BlueprintSheet from "@/components/diagram/BlueprintSheet";
import type { ProjectView } from "./views";
import styles from "./ProjectPanel.module.css";

type Props = { project: ProjectView; next: ProjectView; instant?: boolean; onClose(): void; onNext(slug: string): void };

const FOCUSABLE = 'a[href], button:not([disabled]), input, textarea, select, [tabindex]:not([tabindex="-1"])';

export default function ProjectPanel({ project: p, next, instant, onClose, onNext }: Props) {
  const { ask } = useChat();
  const pathname = usePathname();
  const ref = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLAnchorElement>(null);
  const titleId = `panel-${p.slug}`;

  // Lock page scroll while open; released on close, on unmount, and when navigating away from Projects.
  const onProjects = pathname.startsWith("/projects");
  useEffect(() => {
    if (!onProjects) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [onProjects]);

  useEffect(() => {
    closeRef.current?.focus({ preventScroll: true });
    ref.current?.querySelector("[data-scroll]")?.scrollTo(0, 0);
  }, [p.slug]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key !== "Tab" || !ref.current) return;
      const items = [...ref.current.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => el.offsetParent !== null);
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      const inside = ref.current.contains(document.activeElement);
      if (e.shiftKey && (document.activeElement === first || !inside)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (document.activeElement === last || !inside)) {
        e.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    // instant: opened from a shared link, so it was already on screen; don't slide it in again on hydration.
    <div className={styles.layer} data-instant={instant ? "" : undefined}>
      <Link href="/projects" className={styles.scrim} tabIndex={-1} aria-hidden="true" scroll={false}
        onClick={(e) => { e.preventDefault(); onClose(); }} />
      <div ref={ref} className={styles.panel} role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <div className={styles.bar}>
          <span className={styles.crumb}>Projects / <b>{p.title}</b></span>
          <Link ref={closeRef} href="/projects" className={styles.close} scroll={false}
            onClick={(e) => { e.preventDefault(); onClose(); }}>
            <span aria-hidden="true">✕</span>
            <span className="visually-hidden">Close</span>
          </Link>
        </div>
        <div className={styles.content} data-scroll>
          <span className={styles.date}>{p.date}</span>
          <h2 id={titleId}>{p.title}</h2>
          <p className={styles.summary}>{p.summary}</p>
          {p.stack.length > 0 && <p className={styles.stack}>{p.stack.join(" · ")}</p>}
          {p.links.length > 0 && (
            <p className={styles.links}>
              {p.links.map((l) => (
                <a key={l.href} href={l.href} target="_blank" rel="noreferrer">{l.label} ↗</a>
              ))}
            </p>
          )}
          {p.diagram && (
            <div className={styles.figure}>
              <BlueprintSheet svg={p.diagram.svg} title={p.title} figure={p.diagram.figure} date={p.date} caption={p.diagram.caption} />
            </div>
          )}
          {p.results.length > 0 && (
            <ul className={styles.results} aria-label="Results">
              {p.results.map((r) => <li key={r.label}>{r.value} {r.label}</li>)}
            </ul>
          )}
          <div className={styles.body} dangerouslySetInnerHTML={{ __html: p.bodyHtml }} />
          {p.placeholder && <p className={styles.soon}>More details soon.</p>}
          <div className={styles.foot}>
            {p.askQuestion && (
              <Link href={`/?q=${encodeURIComponent(p.askQuestion)}`} className={styles.ask}
                onClick={(e) => {
                  e.preventDefault();
                  ask(p.askQuestion!);
                }}>
                Ask NishanthLM about {p.title} →
              </Link>
            )}
            {next.slug !== p.slug && (
              <button type="button" className={styles.next} onClick={() => onNext(next.slug)}>
                Next: {next.title} →
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
