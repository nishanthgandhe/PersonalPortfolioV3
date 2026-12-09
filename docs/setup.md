# Setting up the chat

Everything here is free. You create each account and paste each key yourself, and nobody else needs to see the values.

Every value goes in two places:
- **`.env.local`** in the project folder, for the local scripts. Start by copying the template: `cp .env.example .env.local`. Git ignores this file.
- **Vercel**, under Project → Settings → Environment Variables (step 7).

Names in `CODE` are the exact variable names.

---

## 1. Supabase (database and search)

1. Go to supabase.com, sign in with GitHub, and create a **New project**. Any name and region work, and the Free plan is enough. Save the database password somewhere, though the site never uses it.
2. When the project is ready, open **SQL Editor** → **New query**. Paste in the whole of `supabase/migrations/0001_chat.sql` and click **Run**. It should finish with no errors.
3. Open **Project Settings** → **API** (or **API Keys**):
   - Project URL → `SUPABASE_URL`
   - The **service_role** key (or the newer **secret** key, starting `sb_secret_`) → `SUPABASE_SERVICE_ROLE_KEY`

   Use the service key, not the anon or publishable one. It's server-only and never reaches the browser.

## 1b. TAMU AI Chat (first choice, while you're at A&M)

Sign in at tamu.ai and create an API key (the docs at docs.tamus.ai explain how) → `TAMU_AI_API_KEY`. The default model is `protected.Claude-Opus-5`; change it with `TAMU_AI_MODEL` (names as `GET https://chat-api.tamu.ai/api/models` lists them).

Answers come out of your daily TAMU token allowance, which you share with your own use of TAMU AI. If it runs out, or the key stops working after you graduate, the chat moves on to the free providers below without anything breaking.

## 2. Google AI Studio (Gemini, the backup model)

aistudio.google.com → **Get API key** → **Create API key** → `GEMINI_API_KEY`.

## 3. Groq (the next backup)

console.groq.com → **API Keys** → **Create API Key** → `GROQ_API_KEY`.

## 4. Cloudflare (the third model and the bot check)

1. Sign up at dash.cloudflare.com. Your **Account ID** is on the account home page, or under Workers & Pages in the right sidebar → `CLOUDFLARE_ACCOUNT_ID`.
2. Go to **My Profile** → **API Tokens** → **Create Token** → **Custom token**. Give it the permission **Account · Workers AI · Read** → `CLOUDFLARE_API_TOKEN`.
3. Set up **Turnstile**: go to Turnstile → **Add widget**.
   - Name: anything.
   - Hostnames: `nishanthgandhe.live`, `localhost`, and `vercel.app` (that last one lets preview deployments pass the check).
   - Widget mode: **Managed**.
   - Site key → `NEXT_PUBLIC_TURNSTILE_SITE_KEY`
   - Secret key → `TURNSTILE_SECRET_KEY`

## 5. Two secrets you generate

Run this twice in a terminal and use one result for each:

```bash
openssl rand -base64 32
```

- One → `SESSION_SECRET` (signs chat sessions)
- The other → `CRON_SECRET` (lets only Vercel's daily job call the keep-alive)

## 6. Discord alert (optional)

This is for a message if the daily database ping ever fails.

In your own Discord server, open a channel's settings (⚙) → **Integrations** → **Webhooks** → **New Webhook** → **Copy Webhook URL** → `ALERT_WEBHOOK_URL`.

Leave `GEMINI_MODEL`, `GROQ_MODEL`, `CLOUDFLARE_MODEL` and `LLM_ORDER` empty unless a model gets retired (all three providers retire models often; Dec 2026 defaults: `protected.Claude-Opus-5`, `gemini-3.5-flash-lite`, `openai/gpt-oss-20b`, `@cf/meta/llama-3.3-70b-instruct-fp8-fast`). The defaults are in `src/lib/server/env.ts`.

**At this point, tell Claude.** It checks that each variable is set (never what it says), checks the model names against your accounts, loads your content into Supabase, runs the safety eval, and generates the saved answers to the suggested questions.

## 7. Vercel (hosting)

1. Go to vercel.com and sign in with the GitHub account that owns the repo → **Add New** → **Project** → import `PersonalPortfolioV3`. The framework is detected as Next.js; leave the build settings as they are.
2. Before the first deploy, open **Environment Variables** and add every name from your `.env.local`, ticking **Production**. Also tick **Preview** if you want preview deployments to have a working chat. They'll search the same database, but they can never write to it, because only production deploys load content.
3. Deploy. The build log should show a line starting `sync:`.
4. The daily keep-alive comes from `vercel.json`. It shows up under Settings → **Cron Jobs** after the first production deploy.

## 8. Domain

In Vercel → Project → **Settings** → **Domains**, add `nishanthgandhe.live` (and `www.nishanthgandhe.live` if you want it). Vercel shows the DNS records to set at your domain registrar, usually an `A` record and/or a `CNAME`. Once they're set, Vercel issues the HTTPS certificate on its own.

If the old site is on this domain now, switching the DNS records is the moment the new site replaces it.

## 9. Discord loop (questions the chat can't answer)

When a visitor asks something about you that isn't in your notes, the chat tells them it passed the question on, and a Discord bot DMs you with **Answer**, **Don't share** and **Ignore**. It stays off until all four `DISCORD_*` variables are set.

1. **Create the app.** Go to discord.com/developers/applications → **New Application** (any name, e.g. "Portfolio chat"). On **General Information**, copy **Application ID** → `DISCORD_APP_ID` and **Public Key** → `DISCORD_PUBLIC_KEY`.
2. **Create the bot.** Open the **Bot** tab → **Reset Token** → copy it → `DISCORD_BOT_TOKEN`. Turn **Public Bot** off so nobody else can add it. It needs no privileged intents.
3. **Make a private server.** In the Discord app: **+** (Add a Server) → **Create My Own** → **For me and my friends**. A bot can only DM people it shares a server with.
4. **Add the bot to it.** Back in the developer portal: **OAuth2** → **URL Generator** → tick the `bot` scope only (no permissions needed) → open the generated URL → pick your private server. Leave that server's **Allow direct messages from server members** on (the default).
5. **Your user id.** Discord → User Settings → **Advanced** → turn on **Developer Mode**. Then right-click your own name → **Copy User ID** → `DISCORD_OWNER_ID`. Only button presses from this id do anything.
6. **Database tables.** Supabase → **SQL Editor** → paste all of `supabase/migrations/0002_owner_loop.sql` → **Run**. It's safe to run again.
7. **Add the four variables** to `.env.local` and to Vercel (Production), then redeploy. The build log should show `sync: never-share seeds 13`, the starter list of private topics.
8. **Point Discord at the site.** Developer portal → **General Information** → **Interactions Endpoint URL** → `https://www.nishanthgandhe.live/api/discord` → **Save Changes**. Discord checks the address with a signed test request; saving only works once the deploy from step 7 is live with the right public key.

**At this point, tell Claude.** It checks that each variable is set (never what it says) and runs the eval. With your go-ahead, you then ask the live chat one question about yourself that isn't in your notes, answer the DM, and ask again to see your answer come back.

How it behaves:
- At most 10 DMs a day and 3 passed-on questions per visitor. Extra questions wait (up to 30, for 30 days), and the daily keep-alive sends the oldest ones.
- Near-duplicates are grouped into one DM ("asked 3 times") instead of pinging again.
- **Answer** saves your words as a note the chat uses right away; **Edit** and **Remove** change it later. **Don't share** makes similar questions get "I don't know" with no ping; **Undo** reverses it. **Ignore** closes that one question and blocks nothing.
