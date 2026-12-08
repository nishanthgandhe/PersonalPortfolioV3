"use client";

import { useEffect, useState, type RefObject } from "react";

export const INTRO_QUESTION = "Who is Nishanth?";
const START_MS = 450;
const PER_CHAR_MS = 50;
const PRESS_MS = 200;
const SEND_MS = 380;

/**
 * Drives the opening intro while <html> has the `intro` class: types the question into the (centered)
 * chat box, "sends" it, then reveals the site and glides the box down to its usual place.
 * A click or key press skips straight to the end.
 */
export function useIntro(box: RefObject<HTMLElement | null>) {
  const [typed, setTyped] = useState<string | null>(null);
  const [pressed, setPressed] = useState(false);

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
      setTyped(null);
      setPressed(false);
      const after = el?.getBoundingClientRect();
      if (el && before && after && after.width > 0) {
        el.animate(
          [
            { transform: `translate(${before.left - after.left}px, ${before.top - after.top}px)`, width: `${before.width}px` },
            { transform: "none", width: `${after.width}px` },
          ],
          { duration: 700, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" },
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
    timers.push(window.setTimeout(() => setPressed(true), t + PRESS_MS));
    timers.push(window.setTimeout(finish, t + SEND_MS));
    return () => {
      timers.forEach(clearTimeout);
      window.removeEventListener("pointerdown", finish, true);
      window.removeEventListener("keydown", finish, true);
    };
  }, [box]);

  return { typed, pressed };
}
