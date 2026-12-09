import type { DiscordMessage } from "./api";
import type { OwnerQuestion } from "@/lib/owner/store";

export type OwnerAction = "answer" | "never" | "ignore" | "edit" | "remove" | "undo" | "modal";
const ACTIONS = new Set<OwnerAction>(["answer", "never", "ignore", "edit", "remove", "undo", "modal"]);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const MAX_ANSWER_LENGTH = 1500;

export const customId = (action: OwnerAction, id: string) => `oq:${action}:${id}`;

export function parseCustomId(s: string): { action: OwnerAction; id: string } | null {
  const [prefix, action, id, ...rest] = s.split(":");
  if (prefix !== "oq" || rest.length || !ACTIONS.has(action as OwnerAction) || !UUID.test(id ?? "")) return null;
  return { action: action as OwnerAction, id };
}

const ZWSP = "​";
/** Visitor text shown as inert plain text: markdown escaped, mentions and <…> syntax broken, one line. */
export function escapeForDiscord(text: string): string {
  return text
    .replace(/\s+/g, " ")
    .trim()
    .replace(/[\\*_~`|>#\-[\]()]/g, (c) => `\\${c}`)
    .replace(/@/g, `@${ZWSP}`)
    .replace(/</g, `<${ZWSP}`);
}

/** Clips by code point, so an emoji is never cut in half (Discord rejects lone surrogates). */
const clip = (s: string, n: number) => { const cp = [...s]; return cp.length > n ? `${cp.slice(0, n - 1).join("")}…` : s; };
const button = (label: string, style: 1 | 2 | 4, id: string) => ({ type: 2, style, label, custom_id: id });
const row = (...buttons: object[]) => ({ type: 1, components: buttons });
const message = (content: string, components: unknown[] = []): DiscordMessage =>
  ({ content: clip(content, 2000), components, allowed_mentions: { parse: [] }, flags: 4 });

function header(q: OwnerQuestion): string {
  const lines = ["**Someone asked the chat on your site:**", `> ${clip(escapeForDiscord(q.question), 1100)}`];
  if (q.context) lines.push(`-# after: ${clip(escapeForDiscord(q.context), 300)}`);
  if (q.count > 1) lines.push(`-# asked ${q.count} times`);
  return lines.join("\n");
}

export const pingMessage = (q: OwnerQuestion) =>
  message(header(q), [row(button("Answer", 1, customId("answer", q.id)), button("Don't share", 4, customId("never", q.id)), button("Ignore", 2, customId("ignore", q.id)))]);

export const answeredMessage = (q: OwnerQuestion, answer: string) =>
  message(`${header(q)}\n**Your answer** (the chat uses it now):\n> ${clip(escapeForDiscord(answer), 450)}`,
    [row(button("Edit", 2, customId("edit", q.id)), button("Remove", 4, customId("remove", q.id)))]);

export const neverMessage = (q: OwnerQuestion) =>
  message(`${header(q)}\n**Won't be shared.** Similar questions get "I don't know", and you won't be asked again.`,
    [row(button("Undo", 2, customId("undo", q.id)))]);

export const ignoredMessage = (q: OwnerQuestion) => message(`${header(q)}\n**Ignored.** Nothing was learned or blocked.`);

export function answerModal(q: OwnerQuestion, prefill?: string) {
  return {
    custom_id: customId("modal", q.id),
    title: "Answer for the chat",
    components: [row({
      type: 4, custom_id: "answer", style: 2, label: clip(q.question.replace(/\s+/g, " ").trim(), 45),
      min_length: 2, max_length: MAX_ANSWER_LENGTH, required: true,
      placeholder: "Answer in full sentences, the way you'd tell someone.",
      ...(prefill ? { value: prefill.slice(0, MAX_ANSWER_LENGTH) } : {}),
    })],
  };
}

/** The DM as it should look for the question's current status. */
export function messageFor(q: OwnerQuestion): DiscordMessage {
  switch (q.status) {
    case "answered": return answeredMessage(q, q.answer ?? "");
    case "never": return neverMessage(q);
    case "ignored":
    case "expired": return ignoredMessage(q);
    default: return pingMessage(q);
  }
}
