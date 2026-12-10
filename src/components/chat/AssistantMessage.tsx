"use client";

import Link from "next/link";
import { isAppRoute } from "./links";
import { useEffect, useState } from "react";
import BlueprintSheet from "@/components/diagram/BlueprintSheet";
import type { AssistantMessage as Msg, DiagramRef, Source } from "@/lib/chat/protocol";
import { renderText } from "./renderText";
import styles from "./chat.module.css";

function uniqueBy<T>(items: T[], key: (t: T) => string) {
  const seen = new Set<string>();
  return items.filter((t) => (seen.has(key(t)) ? false : (seen.add(key(t)), true)));
}

function Diagram({ diagram }: { diagram: DiagramRef }) {
  const [svg, setSvg] = useState<string>();
  useEffect(() => {
    if (!/^[a-z0-9-]+$/.test(diagram.slug)) return;
    let live = true;
    fetch(`/diagrams/${diagram.slug}.svg`)
      .then((r) => (r.ok ? r.text() : undefined))
      .then((t) => live && t && setSvg(t))
      .catch(() => {});
    return () => { live = false; };
  }, [diagram.slug]);
  if (!svg) return null;
  return (
    <div className={styles.diagram}>
      <BlueprintSheet svg={svg} title={diagram.title} figure={diagram.figure} date={diagram.date} caption={diagram.caption} />
    </div>
  );
}

function Passages({ sources, open }: { sources: Source[]; open?: boolean }) {
  const titles = uniqueBy(sources, (s) => s.title).map((s) => s.title);
  const shown = titles.slice(0, 2).join(" and ") + (titles.length > 2 ? ` and ${titles.length - 2} more` : "");
  return (
    <details className={styles.found} open={open}>
      <summary>
        Found {sources.length} {sources.length === 1 ? "passage" : "passages"} in {shown}
      </summary>
      <ol>
        {sources.map((s) => (
          <li key={s.id}><b>{s.title}:</b> {s.passage}</li>
        ))}
      </ol>
    </details>
  );
}

export default function AssistantMessage({ message }: { message: Msg }) {
  const { text, sources, state, diagram, note } = message;
  const links = uniqueBy(sources, (s) => s.href);
  const thinking = state === "streaming" && !text && sources.length === 0;

  return (
    <div className={styles.bot}>
      <span className={styles.who}>NishanthLM</span>
      {sources.length > 0 && state !== "fallback" && <Passages sources={sources} />}
      {thinking && <p className={styles.thinking}>Looking through Nishanth&apos;s notes…</p>}
      {state === "fallback" && note && <p className={styles.note}>{note}</p>}
      {text && (
        <div className={styles.body}>
          {renderText(text)}
          {state === "streaming" && <span className={styles.caret} aria-hidden="true" />}
        </div>
      )}
      {state === "fallback" && sources.length > 0 && <Passages sources={sources} open />}
      {diagram && <Diagram diagram={diagram} />}
      {links.length > 0 && state !== "streaming" && (
        <div className={styles.sources}>
          {links.map((s) =>
            isAppRoute(s.href) ? (
              <Link key={s.href} href={s.href}>{s.title}</Link>
            ) : (
              <a key={s.href} href={s.href} {...(s.href.startsWith("mailto:") ? {} : { target: "_blank", rel: "noreferrer" })}>{s.title}</a>
            ),
          )}
        </div>
      )}
    </div>
  );
}
