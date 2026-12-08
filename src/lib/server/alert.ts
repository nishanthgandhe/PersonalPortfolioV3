/** Posts a short message to a Discord webhook. No URL means no alert; a failed post is ignored. */
export async function postAlert(url: string | undefined, text: string): Promise<void> {
  if (!url) return;
  try {
    await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ content: text.slice(0, 1900) }),
      signal: AbortSignal.timeout(5000),
    });
  } catch {
    // An alert that can't be sent must never break the thing it reports on.
  }
}
