"use client";

import { useEffect, useRef, useState } from "react";
import styles from "./BlueprintSheet.module.css";

type Props = {
  svg: string;
  title: string;
  /** Title-block label, e.g. "Project" or "Internship". */
  label?: string;
  figure: string;
  date: string;
  caption: string;
  animate?: boolean;
};

function prefersReducedMotion() {
  return typeof window !== "undefined" && typeof window.matchMedia === "function"
    && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export default function BlueprintSheet({ svg, title, label = "Project", figure, date, caption, animate = true }: Props) {
  const ref = useRef<HTMLElement>(null);
  // Server and first client render agree on `!animate`; motion preferences are read after hydration.
  const [drawn, setDrawn] = useState(!animate);

  useEffect(() => {
    if (drawn) return;
    const el = ref.current;
    if (!el || prefersReducedMotion() || typeof IntersectionObserver === "undefined") {
      setDrawn(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setDrawn(true);
          io.disconnect();
        }
      },
      { threshold: 0.3 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [drawn]);

  return (
    <figure ref={ref} className={styles.sheet} data-drawn={drawn ? "true" : "false"}>
      <div className={styles.titleBlock}>
        <div><span>{label}</span><b>{title}</b></div>
        <div><span>Figure</span><b>{figure}</b></div>
        <div><span>Date</span><b>{date}</b></div>
      </div>
      <div className={styles.drawing} aria-hidden="true" dangerouslySetInnerHTML={{ __html: svg }} />
      <figcaption className={styles.caption}>{caption}</figcaption>
    </figure>
  );
}
