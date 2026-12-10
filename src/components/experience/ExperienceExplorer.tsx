"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useChat } from "@/components/chat/ChatProvider";
import BlueprintSheet from "@/components/diagram/BlueprintSheet";
import type { CareerChart } from "@/lib/experience/chart";
import type { Job } from "@/lib/content/schema";
import styles from "./ExperienceExplorer.module.css";

export type JobView = Pick<Job, "slug" | "company" | "role" | "start" | "end" | "section" | "summary" | "bodyHtml"> & {
  diagram?: { svg: string; title: string; label: string; figure: string; date: string; caption: string };
};

// Below this width there is no room for the detail panel beside the list, so roles open in a bottom sheet.
const PHONE = "(max-width: 1080px)";
const subscribePhone = (cb: () => void) => {
  const mq = window.matchMedia(PHONE);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
};
const noop = () => () => {};

import { askFor } from "./ask";

export { askFor };

export default function ExperienceExplorer({ jobs, chart }: { jobs: JobView[]; chart: CareerChart }) {
  const { ask } = useChat();
  const [selected, setSelected] = useState<string | undefined>(undefined);
  const [hot, setHot] = useState<string | undefined>(undefined);
  const isPhone = useSyncExternalStore(subscribePhone, () => window.matchMedia(PHONE).matches, () => false);
  const hydrated = useSyncExternalStore(noop, () => true, () => false);
  const pushed = useRef(false);
  const detailsRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const slugs = useRef(new Set(jobs.map((j) => j.slug)));
  const opener = useRef<HTMLElement | null>(null);
  const sheetRef = useRef<HTMLDivElement>(null);

  // The URL hash names the selected role: chat source links land on it, and Back closes the phone sheet.
  useEffect(() => {
    const fromHash = () => {
      const id = decodeURIComponent(window.location.hash.slice(1));
      setSelected(slugs.current.has(id) ? id : undefined);
      if (!id) pushed.current = false;
    };
    fromHash();
    window.addEventListener("hashchange", fromHash);
    window.addEventListener("popstate", fromHash);
    return () => {
      window.removeEventListener("hashchange", fromHash);
      window.removeEventListener("popstate", fromHash);
    };
  }, []);

  const select = useCallback((slug: string, fromBar: boolean) => {
    setSelected(slug);
    opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const phone = window.matchMedia(PHONE).matches;
    if (phone && !pushed.current) {
      window.history.pushState(null, "", `#${slug}`);
      pushed.current = true;
    } else {
      window.history.replaceState(null, "", `#${slug}`);
    }
    const panel = detailsRef.current;
    if (fromBar && !phone && panel && panel.getBoundingClientRect().top > window.innerHeight * 0.45) {
      panel.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
    }
  }, []);

  const close = useCallback(() => {
    if (pushed.current) {
      pushed.current = false;
      window.history.back(); // popstate clears the selection
    } else {
      window.history.replaceState(null, "", window.location.pathname);
      setSelected(undefined);
    }
  }, []);

  const sheetOpen = isPhone && selected !== undefined;

  useEffect(() => {
    if (!sheetOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    // A real dialog: Tab wraps inside the sheet, and closing returns focus to the row or bar that opened it.
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") return close();
      if (e.key !== "Tab" || !sheetRef.current) return;
      const items = [...sheetRef.current.querySelectorAll<HTMLElement>("a[href], button:not([disabled])")].filter((el) => el.offsetParent !== null);
      if (items.length === 0) return;
      const [first, last] = [items[0], items[items.length - 1]];
      const inside = sheetRef.current.contains(document.activeElement);
      if (e.shiftKey && (document.activeElement === first || !inside)) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && (document.activeElement === last || !inside)) { e.preventDefault(); first.focus(); }
    };
    window.addEventListener("keydown", onKey);
    const back = opener.current;
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
      back?.focus({ preventScroll: true });
    };
  }, [sheetOpen, close]);

  const work = jobs.filter((j) => j.section === "work");
  const lead = jobs.filter((j) => j.section === "leadership");
  const current = jobs.find((j) => j.slug === selected);
  const rowsFor = (list: JobView[]) => {
    let year = "";
    return list.map((j) => {
      const y = j.start.split(" ").pop() ?? "";
      const marker = j.section === "work" && y !== year ? ((year = y), <li key={`y-${y}`} className={styles.year} aria-hidden="true">{y}</li>) : null;
      return [
        marker,
        <li key={j.slug}>
          <button type="button" className={styles.row} aria-pressed={selected === j.slug} data-hot={hot === j.slug || undefined}
            onClick={() => select(j.slug, false)} onMouseEnter={() => setHot(j.slug)} onMouseLeave={() => setHot(undefined)}>
            <span className={styles.dot} data-section={j.section} aria-hidden="true" />
            <span className={styles.who}><b>{j.company}</b><span>{j.role}</span></span>
            <span className={styles.when}>{j.start} – {j.end}</span>
          </button>
        </li>,
      ];
    });
  };

  return (
    <div className={styles.explorer} data-hydrated={hydrated || undefined}>
      <div role="group" aria-label="Career chart" className={styles.chart}>
        <div className={styles.ticks} aria-hidden="true">
          {chart.years.map((y) => <span key={y.year} data-year={y.year} style={{ left: `${y.left}%` }}><i>{y.year}</i></span>)}
        </div>
        <div className={styles.bars} style={{ height: `${chart.bars.length * 28}px` }}>
          {chart.bars.map((b) => {
            const j = jobs.find((x) => x.slug === b.slug)!;
            return (
              <button key={b.slug} type="button" className={styles.bar} data-section={b.section} data-before={b.labelBefore || undefined}
                data-hot={hot === b.slug || undefined} aria-pressed={selected === b.slug}
                aria-label={`${b.company}, ${j.start} – ${j.end}`}
                style={{ left: `${b.left}%`, width: `${b.width}%`, top: `${b.row * 28}px`, "--room": b.labelRoom } as React.CSSProperties}
                onClick={() => select(b.slug, true)} onMouseEnter={() => setHot(b.slug)} onMouseLeave={() => setHot(undefined)}>
                <span aria-hidden="true">{b.company}</span>
              </button>
            );
          })}
        </div>
        <div className={styles.legend} aria-hidden="true">
          <span><i data-section="work" />Work</span>
          <span><i data-section="leadership" />Leadership and research</span>
        </div>
      </div>

      <div className={styles.split}>
        <div>
          <section aria-label="Roles" className={styles.list}>
            <ol>{rowsFor(work)}</ol>
          </section>
          {lead.length > 0 && (
            <section aria-labelledby="leadership" className={styles.list}>
              <h2 id="leadership" className={styles.leadHead}>Leadership and research</h2>
              <ol>{rowsFor(lead)}</ol>
            </section>
          )}
        </div>

        <div ref={detailsRef} className={styles.details} role="region" aria-label="Role details" data-open={sheetOpen || undefined}>
          {sheetOpen && <div className={styles.scrim} onClick={close} aria-hidden="true" />}
          <div ref={sheetRef} className={styles.sheet} {...(sheetOpen ? { role: "dialog", "aria-modal": true, "aria-label": current?.company } : {})}>
            {sheetOpen && (
              <button ref={closeRef} type="button" className={styles.close} onClick={close}>Close</button>
            )}
            {!current && <p className={styles.empty}><span>Nothing selected</span>Pick a role on the chart or the list to see what I did there.</p>}
            {jobs.map((j) => (
              <article key={j.slug} id={j.slug} className={styles.detail} data-selected={selected === j.slug || undefined}>
                <span className={styles.dates}>{j.start} – {j.end}</span>
                <h2>{j.company}</h2>
                <p className={styles.role}>{j.role}</p>
                <p className={styles.summary}>{j.summary}</p>
                <div className={styles.prose} dangerouslySetInnerHTML={{ __html: j.bodyHtml }} />
                {j.diagram && (
                  <div className={styles.figure}>
                    <BlueprintSheet svg={j.diagram.svg} title={j.diagram.title} label={j.diagram.label} figure={j.diagram.figure} date={j.diagram.date} caption={j.diagram.caption} />
                  </div>
                )}
                <Link href={`/?q=${encodeURIComponent(askFor(j.company))}`} className={styles.ask}
                  onClick={(e) => { e.preventDefault(); ask(askFor(j.company)); }}>
                  Ask NishanthLM about {j.company} →
                </Link>
              </article>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
