import type React from "react";

/** Blue-pencil interest sketches for the About page (no photos of hobbies exist; these stand in). */
export type SketchKey = "manga" | "cooking" | "pickleball" | "projects" | "music" | "generic";

// Whole words only, so "basketball" doesn't get the paddle and "thread" doesn't get the manga.
const MATCH: [RegExp, SketchKey][] = [
  [/\b(manga|manhwa|webtoons?|comics?|reading|books?)\b/i, "manga"],
  [/\b(cook\w*|bak(e|es|ed|ing)|food|recipes?)\b/i, "cooking"],
  [/\b(pickleball|tennis|table tennis|ping ?pong|badminton|padel|squash)\b/i, "pickleball"],
  [/\b(projects?|build\w*|coding|code|hack\w*)\b/i, "projects"],
  [/\b(music|songs?|listening)\b/i, "music"],
];

export function sketchFor(interest: string): SketchKey {
  return MATCH.find(([re]) => re.test(interest))?.[1] ?? "generic";
}

const STROKES: Record<SketchKey, React.ReactNode> = {
  manga: (
    <>
      <path pathLength={1} style={{ "--i": 0 } as React.CSSProperties} d="M14 42 Q37 34 60 42 Q83 34 106 42 L106 94 Q83 86 60 94 Q37 86 14 94 Z" />
      <path pathLength={1} style={{ "--i": 1 } as React.CSSProperties} d="M60 42 L60 94" />
      <path pathLength={1} style={{ "--i": 2 } as React.CSSProperties} d="M21 49 L53 46 L53 63 L21 66 Z" />
      <path pathLength={1} style={{ "--i": 3 } as React.CSSProperties} d="M21 70 L35 69 L35 87 L21 88 Z" />
      <path pathLength={1} style={{ "--i": 4 } as React.CSSProperties} d="M39 69 L53 67 L53 84 L39 86 Z" />
      <path pathLength={1} style={{ "--i": 5 } as React.CSSProperties} d="M67 47 L99 49 L99 70 L67 68 Z" />
      <path pathLength={1} style={{ "--i": 6 } as React.CSSProperties} d="M67 74 L99 76" />
      <path pathLength={1} style={{ "--i": 6 } as React.CSSProperties} d="M67 81 L90 82" />
      <path pathLength={1} style={{ "--i": 7 } as React.CSSProperties} d="M70 22 Q70 8 88 8 Q106 8 106 20 Q106 32 88 32 L80 32 L72 39 L75 31 Q70 28 70 22 Z" />
      <path pathLength={1} style={{ "--i": 8 } as React.CSSProperties} d="M88 14 L88 22 M88 26 L88 27" />
    </>
  ),
  cooking: (
    <>
      <circle pathLength={1} style={{ "--i": 0 } as React.CSSProperties} cx="52" cy="72" r="26" />
      <path pathLength={1} style={{ "--i": 1 } as React.CSSProperties} d="M77 66 L110 56 L113 63 L79 75" />
      <path pathLength={1} style={{ "--i": 2 } as React.CSSProperties} d="M40 63 Q46 56 56 60 Q66 62 64 72 Q62 84 50 84 Q38 82 40 72 Z" />
      <circle pathLength={1} style={{ "--i": 3 } as React.CSSProperties} cx="52" cy="71" r="5" />
      <path pathLength={1} style={{ "--i": 4 } as React.CSSProperties} d="M36 38 Q30 30 36 22 Q42 14 36 6" />
      <path pathLength={1} style={{ "--i": 5 } as React.CSSProperties} d="M52 34 Q46 26 52 18 Q58 10 52 2" />
      <path pathLength={1} style={{ "--i": 6 } as React.CSSProperties} d="M68 38 Q62 30 68 22 Q74 14 68 6" />
    </>
  ),
  pickleball: (
    <>
      <path pathLength={1} style={{ "--i": 0 } as React.CSSProperties} d="M30 16 Q60 6 76 32 Q88 58 62 72 Q36 84 24 56 Q14 30 30 16 Z" />
      <path pathLength={1} style={{ "--i": 1 } as React.CSSProperties} d="M57 74 L67 104 L75 101 L65 71" />
      <circle pathLength={1} style={{ "--i": 2 } as React.CSSProperties} cx="95" cy="34" r="12" />
      <circle pathLength={1} style={{ "--i": 3 } as React.CSSProperties} cx="91" cy="30" r="1.6" />
      <circle pathLength={1} style={{ "--i": 3 } as React.CSSProperties} cx="99" cy="31" r="1.6" />
      <circle pathLength={1} style={{ "--i": 3 } as React.CSSProperties} cx="95" cy="38" r="1.6" />
      <circle pathLength={1} style={{ "--i": 3 } as React.CSSProperties} cx="90" cy="38" r="1.6" />
      <path pathLength={1} style={{ "--i": 4 } as React.CSSProperties} d="M104 52 L112 58 M98 56 L102 64" />
    </>
  ),
  projects: (
    <>
      <path pathLength={1} style={{ "--i": 0 } as React.CSSProperties} d="M24 24 L96 24 L96 72 L24 72 Z" />
      <path pathLength={1} style={{ "--i": 1 } as React.CSSProperties} d="M12 82 L108 82 L98 72 L22 72 Z" />
      <path pathLength={1} style={{ "--i": 2 } as React.CSSProperties} d="M34 38 L41 44 L34 50" />
      <path pathLength={1} style={{ "--i": 3 } as React.CSSProperties} d="M47 52 L62 52" />
      <path pathLength={1} style={{ "--i": 4 } as React.CSSProperties} d="M34 60 L80 60" />
      <path pathLength={1} style={{ "--i": 5 } as React.CSSProperties} d="M106 2 L108 10 L116 12 L108 14 L106 22 L104 14 L96 12 L104 10 Z" />
    </>
  ),
  music: (
    <>
      <path pathLength={1} style={{ "--i": 0 } as React.CSSProperties} d="M26 72 Q26 24 60 24 Q94 24 94 72" />
      <path pathLength={1} style={{ "--i": 1 } as React.CSSProperties} d="M18 64 L34 64 L34 94 L18 94 Z" />
      <path pathLength={1} style={{ "--i": 2 } as React.CSSProperties} d="M86 64 L102 64 L102 94 L86 94 Z" />
      <path pathLength={1} style={{ "--i": 3 } as React.CSSProperties} d="M56 88 Q50 92 46 88 Q44 82 52 80 Q58 80 58 86 L58 52 Q68 56 70 64" />
    </>
  ),
  generic: (
    <>
      <path pathLength={1} style={{ "--i": 0 } as React.CSSProperties} d="M60 22 L68 46 L94 46 L73 61 L81 86 L60 71 L39 86 L47 61 L26 46 L52 46 Z" />
      <path pathLength={1} style={{ "--i": 1 } as React.CSSProperties} d="M30 96 Q60 90 90 96" />
    </>
  ),
};

export function Sketch({ name }: { name: SketchKey }) {
  return (
    <svg viewBox="0 0 120 110" aria-hidden="true" focusable="false">
      {STROKES[name]}
    </svg>
  );
}
