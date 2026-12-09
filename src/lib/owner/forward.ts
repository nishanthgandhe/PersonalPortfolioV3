import type { Discord } from "@/lib/discord/api";
import { pingMessage } from "@/lib/discord/messages";
import type { OwnerQuestion, OwnerStore } from "./store";
import { GROUP_THRESHOLD } from "./thresholds";

export const OWNER_LIMITS = { dmPerDay: 10, perSession: 3, maxWaiting: 30, maxAgeDays: 30 };

export type ForwardResult = "pinged" | "grouped" | "queued" | "dropped";

type ForwardDeps = { store: OwnerStore; discord: Discord; defer: (work: () => Promise<void>) => void };

const DM_KEY = "dm:day";

async function dmAndMark(q: OwnerQuestion, store: OwnerStore, discord: Discord) {
  const { channelId, messageId } = await discord.dmOwner(pingMessage(q));
  await store.updateQuestion(q.id, { status: "pinged", channelId, messageId });
}

/**
 * Passes a question to Nishanth. The visitor's reply never waits on Discord: DMs and edits run in
 * `defer` (after the response). A failed DM leaves the question waiting for the daily catch-up.
 */
export async function forwardQuestion(
  input: { question: string; context: string | null; embedding: number[]; sessionKey: string },
  { store, discord, defer }: ForwardDeps,
): Promise<ForwardResult> {
  const near = await store.nearestOpen(input.embedding);
  const updated = near && near.similarity >= GROUP_THRESHOLD ? await store.incrementCount(near.question.id) : null;
  if (updated) {
    if (updated.channelId && updated.messageId) {
      const { channelId, messageId } = updated;
      defer(async () => {
        try {
          // He may have answered or closed it since; then his DM must keep its own buttons.
          const now = await store.getQuestion(updated.id);
          if (now && (now.status === "waiting" || now.status === "pinged")) await discord.editMessage(channelId, messageId, pingMessage(now));
        } catch (e) { console.error("owner: couldn't update a grouped DM:", (e as Error).message); }
      });
    }
    return "grouped";
  }

  if (!(await store.bumpUsage(`p:${input.sessionKey}`, 7200, OWNER_LIMITS.perSession))) return "dropped";

  const record = { question: input.question, context: input.context, embedding: input.embedding };
  if (await store.bumpUsage(DM_KEY, 86_400, OWNER_LIMITS.dmPerDay)) {
    const q = await store.addQuestion(record);
    defer(async () => {
      try { await dmAndMark(q, store, discord); }
      catch (e) { console.error("owner: DM failed, left for the daily catch-up:", (e as Error).message); }
    });
    return "pinged";
  }

  if ((await store.countWaiting()) >= OWNER_LIMITS.maxWaiting) return "dropped";
  await store.addQuestion(record);
  return "queued";
}

/** Daily catch-up: expire stale questions, then DM the oldest waiting ones within the day's cap. */
export async function sendWaiting({ store, discord }: Pick<ForwardDeps, "store" | "discord">): Promise<{ sent: number; expired: number }> {
  const expired = await store.expireOld(OWNER_LIMITS.maxAgeDays);
  let sent = 0;
  for (const q of await store.waiting(OWNER_LIMITS.dmPerDay)) {
    if (!(await store.bumpUsage(DM_KEY, 86_400, OWNER_LIMITS.dmPerDay))) break;
    await dmAndMark(q, store, discord);
    sent++;
  }
  return { sent, expired };
}
