"use client";

import { useEffect, useState, type RefObject } from "react";

export const INTRO_QUESTION = "Who is Nishanth?";
const START_MS = 450;
const PER_CHAR_MS = 50;
const PRESS_MS = 250;
const RELEASE_MS = 420;
const SEND_MS = 620;
/** How long the sent question takes to lift away, and the box to glide to the dock. */
export const LEAVE_MS = 450;
const GLIDE_MS = 1050;
const SETTLED_MS = 2600;

/**
 * Drives the opening intro while <html> has the `intro` class: types the question into the (centered)
 * chat box, "sends" it, then reveals the site and glides the box down to its usual place.
 * The handoff is one motion: the sent question lifts away while the box glides down, and the sidebar
 * and greeting start moving during the glide (their delays live in the CSS under `html.intro-done`).
 * A click or key press skips straight to the handoff.
 */
export function useIntro(box: RefObject<HTMLElement | null>) {
  const [typed, setTyped] = useState<string | null>(null);
  const [pressed, setPressed] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [sent, setSent] = useState(false);

  useEffect(() => {
    const html = document.documentElement;
    if (!html.classList.contains("intro")) return;
    const timers: number[] = [];
    let done = false;

    function finish() {
      if (done) return;
      done = true;
      timers.forEach(clearTimeout);
      window.removeEventListener("pointerdown", finish, true);
      window.removeEventListener("keydown", finish, true);
      const el = box.current;
      const before = el?.getBoundingClientRect();
      html.classList.remove("intro");
      html.classList.add("intro-done");
      setPressed(false);
      setLeaving(true);
      timers.push(window.setTimeout(() => { setTyped(null); setLeaving(false); }, LEAVE_MS));
      timers.push(window.setTimeout(() => html.classList.remove("intro-done"), SETTLED_MS));
      const after = el?.getBoundingClientRect();
      if (el && before && after && after.width > 0) {
        el.animate(
          [
            { transform: `translate(${before.left - after.left}px, ${before.top - after.top}px)`, width: `${before.width}px` },
            { transform: "none", width: `${after.width}px` },
          ],
          { duration: GLIDE_MS, easing: "cubic-bezier(0.55, 0, 0.15, 1)" },
        );
      }
    }

    window.addEventListener("pointerdown", finish, true);
    window.addEventListener("keydown", finish, true);
    let t = START_MS;
    timers.push(window.setTimeout(() => setTyped(""), 0));
    for (let i = 1; i <= INTRO_QUESTION.length; i++) {
      timers.push(window.setTimeout(() => setTyped(INTRO_QUESTION.slice(0, i)), t));
      t += PER_CHAR_MS;
    }
    timers.push(window.setTimeout(() => { setPressed(true); setSent(true); }, t + PRESS_MS));
    timers.push(window.setTimeout(() => setPressed(false), t + RELEASE_MS));
    timers.push(window.setTimeout(finish, t + SEND_MS));
    return () => {
      timers.forEach(clearTimeout);
      window.removeEventListener("pointerdown", finish, true);
      window.removeEventListener("keydown", finish, true);
    };
  }, [box]);

  return { typed, pressed, sent, leaving };
}
