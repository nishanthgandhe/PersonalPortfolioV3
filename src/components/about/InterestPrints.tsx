"use client";

import { useEffect, useRef, useState } from "react";
import { Sketch, sketchFor } from "./sketches";
import styles from "./InterestPrints.module.css";

const TILTS = [-3, 2.5, -1.5, 3, -2];

/** A row of tilted prints, one pencil sketch per interest, that draw themselves in when scrolled to. */
export default function InterestPrints({ interests }: { interests: string[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const [drawn, setDrawn] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    // Nothing animates for people who turn motion off, so there's nothing to wait for.
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      queueMicrotask(() => setDrawn(true));
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setDrawn(true);
          io.disconnect();
        }
      },
      { threshold: 0.25 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div ref={ref} className={styles.wall} data-prints data-drawn={drawn ? "true" : undefined}>
      {interests.map((interest, i) => (
        <figure key={interest} className={styles.print} style={{ "--tilt": `${TILTS[i % TILTS.length]}deg`, "--d": `${i * 160}ms` } as React.CSSProperties}>
          <div className={styles.paper}>
            <Sketch name={sketchFor(interest)} />
          </div>
          <figcaption>{interest}</figcaption>
        </figure>
      ))}
    </div>
  );
}
