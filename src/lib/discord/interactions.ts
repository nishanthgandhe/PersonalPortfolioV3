import type { Discord } from "./api";
import { answerModal, MAX_ANSWER_LENGTH, messageFor, parseCustomId, type OwnerAction } from "./messages";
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

/** Visitor text quoted inside a note: one line, no quotes or angle brackets that could pose as markup. */
const quoteVisitor = (s: string) => [...s.replace(/\s+/g, " ").replace(/["<>]/g, "'").trim()].slice(0, 300).join("");

/** His answer is the fact; the visitor's question is quoted as context only (the prompt says so too). */
export function learnedPassage(q: OwnerQuestion, answer: string): Passage {
  return {
    id: learnedId(q.id),
    sourceId: `learned:${q.id}`,
    title: "Answered by Nishanth",
    href: "/about",
    heading: "Answered by Nishanth",
    text: `Answered by Nishanth\nA visitor asked: “${quoteVisitor(q.question)}”. Nishanth's answer: ${answer.replace(/\s+/g, " ").trim()}`,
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

  /**
   * Claims the new status atomically now (so a second, different tap is "already handled"), then
   * does the slow part after the response. If that fails, the status is put back and the DM is
   * redrawn for whatever the status really is, so his buttons always match.
   */
  async function change(patch: { status: QuestionStatus; answer?: string | null }, work: (claimed: OwnerQuestion) => Promise<void>): Promise<Response> {
    const claimed = await store.transition(q!.id, q!.status, patch);
    if (!claimed) return ephemeral("This question was already handled.");
    deps!.defer(async () => {
      try {
        await work(claimed);
        await discord.editOriginal(token, messageFor(claimed));
      } catch (e) {
        console.error("discord: action failed:", (e as Error).message);
        try {
          const back = (await store.transition(claimed.id, claimed.status, { status: q!.status, answer: q!.answer })) ?? (await store.getQuestion(claimed.id)) ?? q!;
          const m = messageFor(back);
          await discord.editOriginal(token, { ...m, content: `${m.content}\n⚠️ That didn't save. Try again.` });
        } catch { /* nothing more to do */ }
      }
    });
    return json(DEFERRED_UPDATE);
  }

  switch (parsed.action) {
    case "answer":
      return json({ type: 9, data: answerModal(q) });
    case "edit":
      return json({ type: 9, data: answerModal(q, q.answer ?? undefined) });
    case "modal": {
      const answer = (i.data?.components?.[0]?.components?.[0]?.value ?? "").trim();
      if (answer.length < 2) return ephemeral("The answer was empty, so nothing was saved.");
      if (answer.length > MAX_ANSWER_LENGTH) return ephemeral(`Answers can be at most ${MAX_ANSWER_LENGTH} characters.`);
      return change({ status: "answered", answer }, async (c) => {
        const p = learnedPassage(c, answer);
        const [embedding] = await deps.embedPassages([p.text]);
        await store.saveLearned({ ...p, content_hash: hashPassage(p), embedding });
      });
    }
    case "never":
      return change({ status: "never" }, async (c) => {
        const [embedding] = await deps.embedPassages([c.question]);
        await store.addNeverShare({ question: c.question, embedding, origin: "owner", ownerQuestionId: c.id });
      });
    case "undo":
      return change({ status: "pinged" }, (c) => store.removeNeverShareFor(c.id));
    case "ignore":
      return change({ status: "ignored" }, async () => {});
    case "remove":
      return change({ status: "ignored", answer: null }, (c) => store.removeLearned(learnedId(c.id)));
  }
}
