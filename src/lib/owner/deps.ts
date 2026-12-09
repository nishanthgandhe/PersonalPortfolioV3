import "server-only";
import { createDiscord, type Discord } from "@/lib/discord/api";
import { getServerEnv, ownerLoopReady, type ServerEnv } from "@/lib/server/env";
import { createOwnerStore, type OwnerStore } from "./store";

export type OwnerLoop = { env: ServerEnv; store: OwnerStore; discord: Discord };

let memo: OwnerLoop | null | undefined;

/** The owner-loop pieces, or null when Discord isn't configured (the chat then behaves as before). */
export function getOwnerLoop(): OwnerLoop | null {
  if (memo !== undefined) return memo;
  const env = getServerEnv();
  if (!ownerLoopReady(env)) return (memo = null);
  return (memo = {
    env,
    store: createOwnerStore(env.supabaseUrl!, env.supabaseServiceKey!),
    discord: createDiscord({ token: env.discordBotToken!, ownerId: env.discordOwnerId!, appId: env.discordAppId! }),
  });
}
