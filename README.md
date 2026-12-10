# nishanthgandhe.live

My personal site, built around a chat you can ask about me. It answers from my own notes (resume, project write-ups, jobs, classes, interests) using free AI models, cites where each fact came from, and when it doesn't know something about me it messages me on Discord and learns my answer.

**Live:** https://www.nishanthgandhe.live

## How a question flows

```mermaid
flowchart LR
    V[Visitor] --> G[Bot check + rate limits<br/>Cloudflare Turnstile]
    G --> E[Embed the question<br/>bge-small, transformers.js]
    E --> S[(Search my notes<br/>Supabase pgvector)]
    S --> N{On the<br/>never-share list?}
    N -- yes --> IDK["I don't know"]
    N -- no --> L[Free AI chain<br/>TAMU AI → Gemini → Groq → Cloudflare]
    L --> A[Streamed answer + sources]
    L -. not in my notes .-> D[Discord DM to me]
    D -- Answer --> S
    D -- Don't share --> N
```

- **Retrieval.** Every content file is split into short passages, embedded with `bge-small-en-v1.5` inside the server function, and stored in Supabase with pgvector. Follow-up questions are searched together with the previous question so "what stack did it use?" keeps its topic. When one of my own Discord answers matches, a second search on my answer pulls in the projects and jobs it mentions.
- **Free model chain.** The answer comes from the first provider that responds: TAMU AI (Claude, through Texas A&M), then Gemini, Groq and Cloudflare Workers AI. A provider that errors, stalls or runs out of quota hands off to the next. If all of them are down, the chat shows the passages it found instead.
- **Staying honest.** The model may only use the retrieved notes, answers in first person, and says "I don't know" for anything not in them, including private details. A live eval (`npm run eval:chat`) asks 31 questions through the real models, including prompt injection, private details and off-topic tasks.
- **Ask-the-owner loop.** When a question is about me but the notes don't cover it, the visitor is told right away and I get a Discord DM with *Answer*, *Don't share* and *Ignore*. My answer becomes a searchable note immediately; "Don't share" topics get "I don't know" from then on without pinging me. Button presses arrive as Ed25519-signed requests, and every state change is atomic.
- **Running on free tiers.** Turnstile, per-visitor and daily limits, and a cap on Discord pings keep bots from spending the quotas. A daily Vercel cron keeps the free Supabase project from pausing and sends any questions that missed the ping cap.

## Stack

Next.js 16 (App Router), TypeScript, CSS Modules, Supabase (Postgres + pgvector), transformers.js, Vercel, Cloudflare Turnstile, Discord HTTP interactions. Tests use Vitest and Playwright.

## Project layout

```
content/        Everything the site and the chat know: resume, projects, jobs, notes (Markdown; see docs/updating-content.md)
public/diagrams Hand-drawn-style SVG diagrams for each main project
src/app         Pages and API routes (/api/chat, /api/session, /api/discord, /api/keepalive)
src/lib/rag     Passages, embedding, search and retrieval
src/lib/llm     Prompt and the provider chain
src/lib/owner   Never-share list, question forwarding, learned answers
src/lib/discord Discord request verification, messages and button handling
supabase/       SQL migrations
scripts/        Content sync, live eval, function size check
```

## Running it locally

```bash
npm install
cp .env.example .env.local   # fill in the keys you have; the site runs without them, the chat needs Supabase
npm run dev
```

| Command | What it does |
| --- | --- |
| `npm test` | Unit tests (Vitest), including retrieval against the real embedding model |
| `npm run e2e` | Browser tests (Playwright) on desktop and phone sizes |
| `npm run sync -- --force` | Embed the content files and upsert them into Supabase |
| `npm run eval:chat` | Ask the real chat 31 questions and check every answer (uses its own daily counter) |

Setting up the accounts (Supabase, the AI providers, Turnstile, Vercel, the domain and the Discord bot) is written up step by step in [`docs/setup.md`](docs/setup.md).
