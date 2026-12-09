import type { Discord, DiscordMessage } from "./api";
import { answeredMessage, answerModal, ignoredMessage, MAX_ANSWER_LENGTH, neverMessage, parseCustomId, pingMessage, type OwnerAction } from "./messages";
import { verifyDiscordRequest } from "./verify";
import type { OwnerQuestion, OwnerStore, QuestionStatus } from "@/lib/owner/store";
import type { Passage } from "@/lib/rag/passages";
import { hashPassage } from "@/lib/rag/sync";

export type InteractionDeps = {
  publicKey: string;
  ownerId: string;
  store: OwnerStore;
  discord: Discord;
  embedPassages: (texts: string[]) => Promise<number[][]>;
  defer: (work: () => Promise<void>) => void;
};

type Interaction = {
  type: number;
  token?: string;
  user?: { id?: string };
  member?: { user?: { id?: string } };
  data?: { custom_id?: string; components?: { components?: { custom_id?: string; value?: string }[] }[] };
};

/** Which statuses each action may act on; anything else is "already handled". */
const ALLOWED: Record<OwnerAction, QuestionStatus[]> = {
  answer: ["waiting", "pinged"],
  never: ["waiting", "pinged"],
  ignore: ["waiting", "pinged"],
  modal: ["waiting", "pinged", "answered"],
  edit: ["answered"],
  remove: ["answered"],
  undo: ["never"],
};

const json = (body: unknown, status = 200) => Response.json(body, { status });
const ephemeral = (content: string) => json({ type: 4, data: { content, flags: 64 } });
const DEFERRED_UPDATE = { type: 6 };

export const learnedId = (questionId: string) => `learned:${questionId}#0`;

export function learnedPassage(q: OwnerQuestion, answer: string): Passage {
  return {
    id: learnedId(q.id),
    sourceId: `learned:${q.id}`,
    title: "Answered by Nishanth",
    href: "/about",
    heading: q.question,
    text: `Answered by Nishanth — ${q.question}\n${answer}`,
  };
}

/**
 * Discord's HTTP interactions: verify the signature, obey only the owner, answer within Discord's
 * 3-second window, and do slow work (embedding, database writes, editing the DM) in `defer`.
 * Every action is safe to receive twice: the same learned id is upserted, and status checks make
 * a repeated click a no-op.
 */
export async function handleInteraction(req: Request, deps: InteractionDeps | null): Promise<Response> {
  if (!deps) return new Response("Discord loop not configured", { status: 503 });
  const raw = await req.text();
  if (!verifyDiscordRequest(raw, req.headers.get("x-signature-ed25519"), req.headers.get("x-signature-timestamp"), deps.publicKey)) {
    return new Response("invalid request signature", { status: 401 });
  }
  let i: Interaction;
  try { i = JSON.parse(raw) as Interaction; } catch { return new Response("bad request", { status: 400 }); }
  if (i.type === 1) return json({ type: 1 });
  if (i.type !== 3 && i.type !== 5) return ephemeral("Unsupported interaction.");

  if ((i.member?.user?.id ?? i.user?.id) !== deps.ownerId) return ephemeral("Only the site owner can use these buttons.");

  const parsed = parseCustomId(i.data?.custom_id ?? "");
  if (!parsed || (i.type === 5) !== (parsed.action === "modal")) return ephemeral("This question was already handled.");
  const q = await deps.store.getQuestion(parsed.id);
  if (!q || !ALLOWED[parsed.action].includes(q.status)) return ephemeral("This question was already handled.");

  const { store, discord } = deps;
  const token = i.token ?? "";
  const later = (work: () => Promise<DiscordMessage>) => {
    deps.defer(async () => {
      try {
        await discord.editOriginal(token, await work());
      } catch (e) {
        console.error("discord: action failed:", (e as Error).message);
        try {
          await discord.editOriginal(token, { ...pingMessage(q), content: `${pingMessage(q).content}\n⚠️ That didn't save. Try again.` });
        } catch { /* nothing more to do */ }
      }
    });
    return json(DEFERRED_UPDATE);
  };

  switch (parsed.action) {
    case "answer":
      return json({ type: 9, data: answerModal(q) });
    case "edit":
      return json({ type: 9, data: answerModal(q, q.answer ?? undefined) });
    case "modal": {
      const answer = (i.data?.components?.[0]?.components?.[0]?.value ?? "").trim();
      if (answer.length < 2) return ephemeral("The answer was empty, so nothing was saved.");
      if (answer.length > MAX_ANSWER_LENGTH) return ephemeral(`Answers can be at most ${MAX_ANSWER_LENGTH} characters.`);
      return later(async () => {
        const p = learnedPassage(q, answer);
        const [embedding] = await deps.embedPassages([p.text]);
        await store.saveLearned({ ...p, content_hash: hashPassage(p), embedding });
        await store.updateQuestion(q.id, { status: "answered", answer });
        return answeredMessage(q, answer);
      });
    }
    case "never":
      return later(async () => {
        const [embedding] = await deps.embedPassages([q.question]);
        await store.addNeverShare({ question: q.question, embedding, origin: "owner", ownerQuestionId: q.id });
        await store.updateQuestion(q.id, { status: "never" });
        return neverMessage(q);
      });
    case "undo":
      return later(async () => {
        await store.removeNeverShareFor(q.id);
        await store.updateQuestion(q.id, { status: "pinged" });
        return pingMessage(q);
      });
    case "ignore":
      return later(async () => {
        await store.updateQuestion(q.id, { status: "ignored" });
        return ignoredMessage(q);
      });
    case "remove":
      return later(async () => {
        await store.removeLearned(learnedId(q.id));
        await store.updateQuestion(q.id, { status: "ignored", answer: null });
        return ignoredMessage(q);
      });
  }
}
