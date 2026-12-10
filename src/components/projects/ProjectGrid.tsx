"use client";

import { usePathname } from "next/navigation";
import { type ReactNode, useCallback, useEffect, useRef, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import BlueprintSheet from "@/components/diagram/BlueprintSheet";
import ProjectPanel from "./ProjectPanel";
import { projectSlugFromPath } from "./slug";
import type { ProjectView } from "./views";
import styles from "./ProjectGrid.module.css";

const noop = () => () => {};

type Props = { projects: ProjectView[]; openSlug?: string };

export default function ProjectGrid({ projects, openSlug }: Props) {
  const pathname = usePathname();
  const hydrated = useSyncExternalStore(noop, () => true, () => false);
  const fromPath = projectSlugFromPath(pathname);
  const slug = hydrated ? fromPath : openSlug;
  const index = projects.findIndex((p) => p.slug === slug);
  const open = index >= 0 ? projects[index] : undefined;
  const opener = useRef<string | undefined>(undefined);
  const cardRefs = useRef(new Map<string, HTMLAnchorElement>());

  // Once hydrated, the panel renders on <body> so nothing in the page column can trap or cover it.
  const portal = (node: ReactNode) => (hydrated ? createPortal(node, document.body) : node);

  const show = useCallback((next: string) => {
    window.history.pushState(null, "", `/projects/${next}`);
  }, []);

  const close = useCallback(() => {
    window.history.pushState(null, "", "/projects");
  }, []);

  // Focus returns to the card that opened the panel.
  useEffect(() => {
    if (open || !opener.current) return;
    cardRefs.current.get(opener.current)?.focus({ preventScroll: true });
    opener.current = undefined;
  }, [open]);

  return (
    <>
      <ol className={styles.grid} aria-label="Projects">
        {projects.map((p) => (
          <li key={p.slug}>
            <a
              href={`/projects/${p.slug}`}
              className={styles.card}
              ref={(el) => {
                if (el) cardRefs.current.set(p.slug, el);
                else cardRefs.current.delete(p.slug);
              }}
              onClick={(e) => {
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                e.preventDefault();
                opener.current = p.slug;
                show(p.slug);
              }}
            >
              {p.diagram ? (
                <BlueprintSheet compact svg={p.diagram.svg} title={p.title} figure={p.diagram.figure} date={p.date} caption={p.diagram.caption} />
              ) : (
                <div className={styles.noDiagram} aria-hidden="true" />
              )}
              <div className={styles.body}>
                <div className={styles.top}>
                  <h2>{p.title}</h2>
                  <span className={styles.date}>{p.date}</span>
                </div>
                <p>{p.summary}</p>
                {p.stack.length > 0 && <p className={styles.stack}>{p.stack.join(" · ")}</p>}
              </div>
            </a>
          </li>
        ))}
      </ol>
      {open && portal(
        <ProjectPanel
          key={open.slug}
          project={open}
          next={projects[(index + 1) % projects.length]}
          onClose={close}
          onNext={(s) => {
            opener.current = s;
            show(s);
          }}
        />,
      )}
    </>
  );
}
