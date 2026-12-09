const API = "https://discord.com/api/v10";

export type DiscordMessage = { content: string; components: unknown[]; allowed_mentions: { parse: [] }; flags?: number };

export type Discord = {
  dmOwner(m: DiscordMessage): Promise<{ channelId: string; messageId: string }>;
  editMessage(channelId: string, messageId: string, m: DiscordMessage): Promise<void>;
  editOriginal(interactionToken: string, m: DiscordMessage): Promise<void>;
};

/** A minimal Discord REST client: DM the owner, and edit messages. Non-2xx responses throw. */
export function createDiscord(cfg: { token: string; ownerId: string; appId: string; fetch?: typeof fetch }): Discord {
  const f = cfg.fetch ?? fetch;
  let dmChannel: string | undefined;

  async function call<T>(method: string, path: string, body: unknown, auth = true): Promise<T> {
    const res = await f(`${API}${path}`, {
      method,
      headers: { "content-type": "application/json", ...(auth ? { authorization: `Bot ${cfg.token}` } : {}) },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) throw new Error(`discord ${method} ${path.replace(/\/webhooks\/[^/]+\/[^/]+/, "/webhooks/…")}: ${res.status}`);
    return (await res.json()) as T;
  }

  return {
    async dmOwner(m) {
      dmChannel ??= (await call<{ id: string }>("POST", "/users/@me/channels", { recipient_id: cfg.ownerId })).id;
      const sent = await call<{ id: string }>("POST", `/channels/${dmChannel}/messages`, m);
      return { channelId: dmChannel, messageId: sent.id };
    },
    async editMessage(channelId, messageId, m) {
      await call("PATCH", `/channels/${channelId}/messages/${messageId}`, m);
    },
    async editOriginal(interactionToken, m) {
      // Interaction webhooks are authorized by their token, not the bot token.
      await call("PATCH", `/webhooks/${cfg.appId}/${interactionToken}/messages/@original`, m, false);
    },
  };
}
