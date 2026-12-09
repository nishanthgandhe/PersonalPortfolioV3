// Server-only configuration. Every value is optional so the site builds and the pages work with no keys;
// the chat reports itself offline until the pieces it needs are present.

export type ProviderName = "tamu" | "gemini" | "groq" | "cloudflare";
// Default order: TAMU AI (the owner's school allowance, strongest models) first, then the free tiers.
const PROVIDERS: ProviderName[] = ["tamu", "gemini", "groq", "cloudflare"];

export type ServerEnv = {
  supabaseUrl?: string;
  supabaseServiceKey?: string;
  sessionSecret?: string;
  turnstileSecret?: string;
  tamuKey?: string;
  tamuModel: string;
  tamuBaseUrl: string;
  geminiKey?: string;
  geminiModel: string;
  groqKey?: string;
  groqModel: string;
  cfAccountId?: string;
  cfToken?: string;
  cfModel: string;
  llmOrder: ProviderName[];
  cronSecret?: string;
  alertWebhookUrl?: string;
  discordAppId?: string;
  discordPublicKey?: string;
  discordBotToken?: string;
  discordOwnerId?: string;
};

type Source = Record<string, string | undefined>;

const val = (source: Source, key: string) => {
  const v = source[key]?.trim();
  return v ? v : undefined;
};

export function getServerEnv(source: Source = process.env): ServerEnv {
  const order = (val(source, "LLM_ORDER") ?? PROVIDERS.join(","))
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter((s): s is ProviderName => (PROVIDERS as string[]).includes(s));
  return {
    supabaseUrl: val(source, "SUPABASE_URL"),
    supabaseServiceKey: val(source, "SUPABASE_SERVICE_ROLE_KEY"),
    sessionSecret: val(source, "SESSION_SECRET"),
    turnstileSecret: val(source, "TURNSTILE_SECRET_KEY"),
    tamuKey: val(source, "TAMU_AI_API_KEY"),
    tamuModel: val(source, "TAMU_AI_MODEL") ?? "protected.Claude-Opus-5",
    tamuBaseUrl: (val(source, "TAMU_AI_BASE_URL") ?? "https://chat-api.tamu.ai").replace(/\/+$/, ""),
    geminiKey: val(source, "GEMINI_API_KEY"),
    geminiModel: val(source, "GEMINI_MODEL") ?? "gemini-3.5-flash-lite",
    groqKey: val(source, "GROQ_API_KEY"),
    groqModel: val(source, "GROQ_MODEL") ?? "openai/gpt-oss-20b",
    cfAccountId: val(source, "CLOUDFLARE_ACCOUNT_ID"),
    cfToken: val(source, "CLOUDFLARE_API_TOKEN"),
    cfModel: val(source, "CLOUDFLARE_MODEL") ?? "@cf/meta/llama-3.3-70b-instruct-fp8-fast",
    llmOrder: [...new Set(order)],
    cronSecret: val(source, "CRON_SECRET"),
    alertWebhookUrl: val(source, "ALERT_WEBHOOK_URL"),
    discordAppId: val(source, "DISCORD_APP_ID"),
    discordPublicKey: val(source, "DISCORD_PUBLIC_KEY"),
    discordBotToken: val(source, "DISCORD_BOT_TOKEN"),
    discordOwnerId: val(source, "DISCORD_OWNER_ID"),
  };
}

/** The chat can run once it can reach the database and sign session tokens. */
export function chatReady(env: ServerEnv): boolean {
  return Boolean(env.supabaseUrl && env.supabaseServiceKey && env.sessionSecret);
}

/** The ask-the-owner loop runs only when Discord and the database are both configured. */
export function ownerLoopReady(env: ServerEnv): boolean {
  return Boolean(env.supabaseUrl && env.supabaseServiceKey && env.discordAppId && env.discordPublicKey && env.discordBotToken && env.discordOwnerId);
}
