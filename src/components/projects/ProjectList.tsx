"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useChat } from "@/components/chat/ChatProvider";
import BlueprintSheet from "@/components/diagram/BlueprintSheet";
import type { ProjectView } from "./views";
import styles from "./ProjectList.module.css";

type Props = { projects: ProjectView[]; openSlug?: string };

export default function ProjectList({ projects, openSlug }: Props) {
  const { ask } = useChat();
  const [open, setOpen] = useState<string | undefined>(openSlug);
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => setHydrated(true), []);

  function toggle(slug: string) {
    const next = open === slug ? undefined : slug;
    setOpen(next);
    window.history.replaceState(null, "", next ? `/projects/${next}` : "/projects");
  }

  return (
    <ol className={styles.list}>
      {projects.map((p) => {
        const isOpen = open === p.slug;
        const detailId = `project-${p.slug}`;
        return (
          <li key={p.slug} className={styles.item} data-open={isOpen ? "true" : "false"}>
            <h2 className={styles.heading}>
              <button
                type="button"
                className={styles.row}
                aria-expanded={isOpen}
                aria-controls={detailId}
                onClick={() => toggle(p.slug)}
              >
                <span className={styles.title}>{p.title}</span>
                <span className={styles.summary}>{p.summary}</span>
                <span className={styles.date}>{p.date}</span>
              </button>
            </h2>
            <div id={detailId} className={styles.detail} data-project-detail inert={hydrated && !isOpen}>
              <div className={styles.detailInner}>
                <div className={styles.text}>
                  {p.results.length > 0 && (
                    <dl className={styles.results}>
                      {p.results.map((r) => (
                        <div key={r.label}>
                          <dt>{r.value}</dt>
                          <dd>{r.label}</dd>
                        </div>
                      ))}
                    </dl>
                  )}
                  <div className={styles.body} dangerouslySetInnerHTML={{ __html: p.bodyHtml }} />
                  {p.placeholder && <p className={styles.soon}>More details soon.</p>}
                  {p.stack.length > 0 && <p className={styles.stack}>{p.stack.join(" · ")}</p>}
                  <div className={styles.actions}>
                    {p.links.map((l) => (
                      <a key={l.href} href={l.href} target="_blank" rel="noreferrer">{l.label}</a>
                    ))}
                    {p.askQuestion && (
                      <Link
                        href={`/?q=${encodeURIComponent(p.askQuestion)}`}
                        className={styles.ask}
                        onClick={(e) => {
                          e.preventDefault();
                          ask(p.askQuestion!);
                        }}
                      >
                        Ask me about it<span className="visually-hidden">({p.title})</span>
                      </Link>
                    )}
                  </div>
                </div>
                {p.diagram && isOpen && (
                  <div className={styles.figure}>
                    <BlueprintSheet svg={p.diagram.svg} title={p.title} figure={p.diagram.figure} date={p.date} caption={p.diagram.caption} />
                  </div>
                )}
                {p.diagram && !isOpen && (
                  <noscript>
                    <div className={styles.figure}>
                      <BlueprintSheet animate={false} svg={p.diagram.svg} title={p.title} figure={p.diagram.figure} date={p.date} caption={p.diagram.caption} />
                    </div>
                  </noscript>
                )}
              </div>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
