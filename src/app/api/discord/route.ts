import { after } from "next/server";
import { handleInteraction } from "@/lib/discord/interactions";
import { getOwnerLoop } from "@/lib/owner/deps";
import { embedPassages } from "@/lib/rag/embed";

// Discord's Interactions Endpoint URL. Button presses and form submissions arrive here, signed.
export async function POST(req: Request) {
  const loop = getOwnerLoop();
  return handleInteraction(req, loop && {
    publicKey: loop.env.discordPublicKey!,
    ownerId: loop.env.discordOwnerId!,
    store: loop.store,
    discord: loop.discord,
    embedPassages,
    defer: (work) => after(work),
  });
}
