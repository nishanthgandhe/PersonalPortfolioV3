/** The AI ends a reply with this when the question is about Nishanth but the notes don't answer it. */
export const OWNER_MARKER = "⟦ask-owner⟧";

/** Where the text that might still change starts: a possible marker beginning, plus whitespace before it. */
function holdFrom(buf: string): number {
  let k = Math.min(buf.length, OWNER_MARKER.length - 1);
  while (k > 0 && !buf.endsWith(OWNER_MARKER.slice(0, k))) k--;
  let cut = buf.length - k;
  while (cut > 0 && /\s/.test(buf[cut - 1])) cut--;
  return cut;
}

/**
 * Removes the marker from a token stream before the visitor sees it. Holds back only what could
 * still turn out to be a marker (and the whitespace before it), so a marker split across tokens is
 * never shown; `marked()` says whether one was seen once the stream has finished.
 */
export function stripMarker(tokens: AsyncIterable<string>): { tokens: AsyncIterable<string>; marked: () => boolean } {
  let seen = false;
  async function* filtered() {
    let buf = "";
    for await (const t of tokens) {
      buf += t;
      if (buf.includes(OWNER_MARKER)) {
        seen = true;
        buf = buf.split(OWNER_MARKER).join("");
      }
      const cut = holdFrom(buf);
      if (cut > 0) {
        yield buf.slice(0, cut);
        buf = buf.slice(cut);
      }
    }
    const rest = seen ? buf.trimEnd() : buf;
    if (rest) yield rest;
  }
  return { tokens: filtered(), marked: () => seen };
}
