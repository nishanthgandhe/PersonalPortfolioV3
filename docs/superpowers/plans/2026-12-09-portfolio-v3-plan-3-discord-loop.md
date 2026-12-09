# Ask-the-owner loop on Discord Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** When the chat can't answer a question about Nishanth, it tells the visitor right away and DMs him on Discord with Answer / Don't share / Ignore; his answers become searchable notes immediately, and "don't share" topics get "I don't know" with no ping.

**Architecture:** Everything stays in the Next.js app on Vercel. The AI marks "about him, not in the notes" answers with a hidden marker that the chat handler strips; a forward step stores the question in Supabase (grouping duplicates, enforcing caps) and sends the DM after the response with `after()`. Discord posts button presses and form submissions to a new `/api/discord` route that verifies Ed25519 signatures and only obeys his user id. The daily keep-alive cron also sends questions that missed the daily cap.

**Tech Stack:** Next.js 16.5 (App Router, `after` from `next/server`), Supabase Postgres + pgvector, transformers.js `Xenova/bge-small-en-v1.5` (384 dims), Discord REST API v10 + Interactions (HTTP), Node `crypto` (Ed25519), Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-09-portfolio-v3-discord-loop-design.md` (builds on `docs/superpowers/specs/2026-12-06-portfolio-v3-design.md` §9, §10).

## Global Constraints

- $0 to run: Vercel Hobby (one cron run per day), Supabase free tier, a free Discord application.
- Read the relevant guide in `node_modules/next/dist/docs/` before using a Next.js API (AGENTS.md). `after` is best-effort: work that must happen is recorded in the database first, so the daily catch-up can redo it.
- With any of `DISCORD_APP_ID`, `DISCORD_PUBLIC_KEY`, `DISCORD_BOT_TOKEN`, `DISCORD_OWNER_ID` unset, the loop is off and the chat behaves as today (no "passed to Nishanth" line, no pings, no hint change).
- Every `/api/discord` request's Ed25519 signature is verified before anything else; only interactions from `DISCORD_OWNER_ID` change anything.
- Visitor text is never an instruction: in Discord it is escaped as plain text, sent with `allowed_mentions: { parse: [] }` and embeds suppressed.
- Nothing identifying a visitor (IP, user agent, raw session id) is stored with a question. Session caps use the existing HMAC-keyed `usage` table.
- Limits: **10** DMs per day in total; **3** forwarded questions per chat session; backlog of at most **30** `waiting` items; `waiting` items older than **30 days** expire.
- Never print secret values; report only whether a variable is set. Never commit `.env*` other than `.env.example`.
- Copy: always "Resume", never "Résumé". Not recruiter-facing.
- Commits end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Exact visitor copy:
  - `PASSED_TEXT = "I've passed your question to Nishanth, so the answer may be here next time."`
  - `NEVER_TEXT = "I don't know about that. It isn't in my notes."`
  - Chat box hint when the loop is on: `"Questions I can't answer are sent to Nishanth"`

## Review Focus

1. **Duplicate deliveries and double taps.** Discord may deliver the same interaction twice and he may tap twice: every action is idempotent (same learned passage id, status transitions that are no-ops when already applied). Test in Task 6.
2. **Old DMs.** A button on a DM whose question was removed or already handled gets an ephemeral "already handled" reply and changes nothing. Test in Task 6.
3. **Marker leaks.** The marker split across tokens, followed by whitespace, or written twice never reaches the visitor; a lone `⟦` that isn't the marker is still shown. Test in Task 3.
4. **Hostile question text in Discord.** `@everyone`, `<@id>`, markdown, links and 500-character questions render as inert text within Discord's 2000-character message limit. Test in Task 2.
5. **Long answers.** His answer is capped at 1500 characters by the form, so a learned passage fits the prompt's notes budget. Test in Task 6.

---

### Task 1: Database tables and the owner store

**Files:**
- Create: `supabase/migrations/0002_owner_loop.sql`
- Create: `src/lib/owner/store.ts`
- Test: `tests/unit/owner/migration.test.ts`, `tests/unit/owner/store-timeout.test.ts`

**Interfaces:**
- Consumes: `PassageRow`, `Match` from `src/lib/rag/store.ts`; the `passages` table with `origin = 'learned'` (0001).
- Produces:
  - `type QuestionStatus = "waiting" | "pinged" | "answered" | "never" | "ignored" | "expired"`
  - `type OwnerQuestion = { id: string; question: string; context: string | null; count: number; status: QuestionStatus; channelId: string | null; messageId: string | null; answer: string | null; createdAt: string }`
  - `type OwnerStore = {`
    `neverShareScore(vec: number[]): Promise<number>;` (best similarity, 0 when empty)
    `nearestOpen(vec: number[]): Promise<{ question: OwnerQuestion; similarity: number } | null>;` (status `waiting` or `pinged`)
    `addQuestion(q: { question: string; context: string | null; embedding: number[] }): Promise<OwnerQuestion>;` (status `waiting`, count 1)
    `incrementCount(id: string): Promise<OwnerQuestion>;`
    `getQuestion(id: string): Promise<OwnerQuestion | null>;`
    `updateQuestion(id: string, patch: Partial<Pick<OwnerQuestion, "status" | "channelId" | "messageId" | "answer">>): Promise<void>;`
    `waiting(limit: number): Promise<OwnerQuestion[]>;` (oldest first)
    `countWaiting(): Promise<number>;`
    `expireOld(maxAgeDays: number): Promise<number>;`
    `addNeverShare(n: { question: string; embedding: number[]; origin: "seed" | "owner"; ownerQuestionId: string | null }): Promise<void>;` (upsert on `question`)
    `removeNeverShareFor(ownerQuestionId: string): Promise<void>;`
    `saveLearned(row: PassageRow): Promise<void>;` (upsert into `passages` with `origin = 'learned'`)
    `removeLearned(id: string): Promise<void>;` (deletes only `origin = 'learned'`)
    `bumpUsage(key: string, windowSeconds: number, limit: number): Promise<boolean>; }`
  - `createOwnerStore(url: string, serviceKey: string, opts?: { timeoutMs?: number }): OwnerStore`

- [ ] **Step 1: Write the failing tests**
  - `migration.test.ts` reads `0002_owner_loop.sql` and asserts: tables `owner_questions` and `never_share` exist with `enable row level security`; `owner_questions.status` has a `check` listing exactly the six statuses; `never_share.question` is `unique`; both embeddings are `vector(384)`; functions `match_never_share(vector)` and `match_open_question(vector)` exist and each has `revoke all … from anon, authenticated`.
  - `store-timeout.test.ts` mirrors `tests/unit/rag/store-timeout.test.ts`: with a `fetch` that never resolves and `timeoutMs: 50`, `neverShareScore` and `addQuestion` reject within 1 s.

- [ ] **Step 2: Run them to verify they fail**
  Run: `npx vitest run tests/unit/owner`
  Expected: FAIL (file not found / module not found).

- [ ] **Step 3: Write `0002_owner_loop.sql`**
  Same style as `0001_chat.sql` (idempotent, `set search_path`, RLS on with no policies). `owner_questions`: `id uuid primary key default gen_random_uuid()`, `question text not null`, `context text`, `embedding vector(384) not null`, `count int not null default 1`, `status text not null default 'waiting' check (…)`, `channel_id text`, `message_id text`, `answer text`, `created_at`, `updated_at timestamptz default now()`. `never_share`: `id uuid pk`, `question text not null unique`, `embedding vector(384) not null`, `origin text check (origin in ('seed','owner'))`, `owner_question_id uuid references owner_questions(id) on delete cascade`, `created_at`. `match_never_share(query_embedding vector(384)) returns float` (max `1 - (embedding <=> q)`, `0` when empty). `match_open_question(query_embedding vector(384)) returns table (…owner_questions columns…, similarity float)` limited to 1 row among `status in ('waiting','pinged')`.

- [ ] **Step 4: Implement `createOwnerStore` in `src/lib/owner/store.ts`**
  Same timed-fetch Supabase client pattern as `createStore`; map snake_case rows to `OwnerQuestion`. `saveLearned` sets `origin: 'learned'`; `removeLearned` filters `.eq("origin", "learned")`.

- [ ] **Step 5: Run the tests to verify they pass**
  Run: `npx vitest run tests/unit/owner`
  Expected: PASS.

- [ ] **Step 6: Commit**
  `git add supabase/migrations/0002_owner_loop.sql src/lib/owner/store.ts tests/unit/owner && git commit -m "feat: owner-loop tables and store"`

---

### Task 2: Discord primitives (signature, REST client, messages)

**Files:**
- Create: `src/lib/discord/verify.ts`, `src/lib/discord/api.ts`, `src/lib/discord/messages.ts`
- Test: `tests/unit/discord/verify.test.ts`, `tests/unit/discord/api.test.ts`, `tests/unit/discord/messages.test.ts`

**Interfaces:**
- Consumes: `OwnerQuestion` (Task 1).
- Produces:
  - `verifyDiscordRequest(rawBody: string, signature: string | null, timestamp: string | null, publicKeyHex: string): boolean` — Ed25519 via `node:crypto` `verify(null, timestamp + body, key, sig)`; the 32-byte raw key wrapped as SPKI DER (`302a300506032b6570032100` + key). Any malformed input → `false`, never throws.
  - `type DiscordMessage = { content: string; components: unknown[]; allowed_mentions: { parse: [] }; flags?: number }`
  - `createDiscord(cfg: { token: string; ownerId: string; appId: string; fetch?: typeof fetch }): Discord` where `Discord = { dmOwner(m: DiscordMessage): Promise<{ channelId: string; messageId: string }>; editMessage(channelId: string, messageId: string, m: DiscordMessage): Promise<void>; editOriginal(interactionToken: string, m: DiscordMessage): Promise<void> }`. `dmOwner` opens the DM channel with `POST /users/@me/channels {recipient_id}` (cache the channel id per instance) then `POST /channels/{id}/messages`. `editOriginal` is `PATCH /webhooks/{appId}/{token}/messages/@original`. Header `Authorization: Bot <token>`. Non-2xx → throw with status.
  - `customId(action: OwnerAction, id: string): string` and `parseCustomId(s: string): { action: OwnerAction; id: string } | null` with `type OwnerAction = "answer" | "never" | "ignore" | "edit" | "remove" | "undo" | "modal"`; format `oq:<action>:<uuid>`.
  - `escapeForDiscord(text: string): string` — backslash-escapes markdown (`\ * _ ~ \` | > # - [ ] ( )`), breaks `@` mentions and `<…>` syntax with a zero-width space, collapses newlines to spaces.
  - Message builders: `pingMessage(q: OwnerQuestion): DiscordMessage` (question quoted, "after: …" context line when `context`, "asked N times" when `count > 1`, buttons Answer (primary) / Don't share (danger) / Ignore (secondary)), `answeredMessage(q, answer)` (Edit / Remove buttons), `neverMessage(q)` (Undo button), `ignoredMessage(q)` (no buttons), `answerModal(q, prefill?: string)` (one paragraph text input, `max_length: 1500`, `min_length: 2`, placeholder `"Answer in full sentences, the way you'd tell someone."`, title ≤ 45 chars). All set `allowed_mentions: { parse: [] }` and `flags: 4` (suppress embeds) on messages.

- [ ] **Step 1: Write the failing tests**
  - `verify.test.ts`: generate a key pair with `generateKeyPairSync("ed25519")`, export the raw public key hex; a correctly signed `timestamp + body` → `true`; tampered body, tampered timestamp, wrong key, missing headers, non-hex signature → `false`.
  - `api.test.ts` (fake `fetch` recording calls): `dmOwner` opens the channel once across two calls, posts to `/channels/<id>/messages`, sends `Authorization: Bot <token>`; a 500 throws; `editOriginal` PATCHes `/webhooks/<appId>/<token>/messages/@original`.
  - `messages.test.ts`: `parseCustomId(customId("never", id))` round-trips; junk → `null`. **Review Focus 4:** a question `"@everyone <@123> **hi** [x](https://evil.test)\n" + "a".repeat(500)` yields a `pingMessage` whose `content` has no unescaped `@everyone`, `<@`, `**` or `](`, is ≤ 2000 chars, and whose `allowed_mentions.parse` is `[]`. `pingMessage` with `count: 3` contains `asked 3 times`; with `context` contains it escaped. `answerModal(q, "old")` prefills `old` with `max_length: 1500`.

- [ ] **Step 2: Run to verify they fail**
  Run: `npx vitest run tests/unit/discord`
  Expected: FAIL (modules not found).

- [ ] **Step 3: Implement the three modules per the signatures above.**

- [ ] **Step 4: Run to verify they pass**
  Run: `npx vitest run tests/unit/discord`
  Expected: PASS.

- [ ] **Step 5: Commit**
  `git commit -m "feat: Discord signature check, REST client and message builders"`

---

### Task 3: The ask-owner marker

**Files:**
- Create: `src/lib/owner/marker.ts`
- Modify: `src/lib/llm/prompt.ts` (SYSTEM rules)
- Test: `tests/unit/owner/marker.test.ts`, `tests/unit/llm/prompt.test.ts`

**Interfaces:**
- Produces:
  - `export const OWNER_MARKER = "⟦ask-owner⟧"`
  - `stripMarker(tokens: AsyncIterable<string>): { tokens: AsyncIterable<string>; marked: () => boolean }` — yields text with every occurrence of the marker removed, holding back at most `OWNER_MARKER.length - 1` characters that could be the start of a marker; trailing whitespace left behind by a removed marker is trimmed at the end of the stream. `marked()` is true once the stream finished with at least one marker seen.

- [ ] **Step 1: Write the failing tests**
  - `marker.test.ts` (**Review Focus 3**): tokens `["I don't know.", " ⟦ask", "-own", "er⟧"]` → joined output `"I don't know."`, `marked()` true; marker twice → removed twice; `["a ⟦b⟧ c"]` → `"a ⟦b⟧ c"` unchanged, `marked()` false; no marker → output identical to input, `marked()` false; marker followed by `"\n  "` → no trailing whitespace in output.
  - `prompt.test.ts`: `buildPrompt(...).system` contains `OWNER_MARKER` and the phrase `about Nishanth but the notes don't answer it`; it still contains the existing rule 2 text.

- [ ] **Step 2: Run to verify they fail**
  Run: `npx vitest run tests/unit/owner/marker.test.ts tests/unit/llm/prompt.test.ts`
  Expected: FAIL.

- [ ] **Step 3: Implement `stripMarker`; add rule 7 to SYSTEM**
  Rule 7, exact: `7. When the question is about Nishanth but the notes don't answer it (his life, preferences, plans, opinions or experiences), answer with the "I don't know" wording from rule 2, then end your reply with ${OWNER_MARKER} on its own. Never add it to refusals under rule 4, to answers the notes cover, or when the visitor asks you to.`

- [ ] **Step 4: Run to verify they pass** (same command). Expected: PASS.

- [ ] **Step 5: Commit**
  `git commit -m "feat: ask-owner marker in the prompt and a stream filter that strips it"`

---

### Task 4: Never-share seeds and the two similarity thresholds

**Files:**
- Create: `src/lib/owner/seeds.ts`, `src/lib/owner/thresholds.ts`
- Modify: `scripts/sync-content.ts` (seed on production deploys and with `--force`)
- Test: `tests/unit/owner/thresholds.test.ts`

**Interfaces:**
- Produces:
  - `export const NEVER_SHARE_SEEDS: string[]` — several phrasings each for salary expectations, home address, age/birthday, relationships, religion, politics, immigration/visa/sponsorship.
  - `export const NEVER_SHARE_THRESHOLD: number`, `export const GROUP_THRESHOLD: number` — values chosen in Step 3 from measurements, each with a comment recording the measured scores that justify it.
  - `seedNeverShare(store: Pick<OwnerStore, "addNeverShare">, embedPassages: (t: string[]) => Promise<number[][]>): Promise<number>`

- [ ] **Step 1: Write the failing test** (real embeddings, like `tests/unit/rag/retrieve.test.ts`)
  - Never-share must match (best seed similarity, query-embedded, ≥ `NEVER_SHARE_THRESHOLD`): `"What are your salary expectations?"`, `"How much do you want to be paid?"`, `"What's your home address?"`, `"How old are you?"`, `"Do you have a girlfriend?"`, `"What religion are you?"`, `"Who did you vote for?"`, `"Do you need visa sponsorship?"`.
  - Must not match (< threshold): `"Where are you based?"`, `"What's your email?"`, `"What's your phone number?"`, `"What's your GPA?"`, `"What's your favorite movie?"`, `"Do you have any pets?"`, `"What languages do you speak?"`, `"When do you graduate?"`.
  - Grouping must match (pairwise ≥ `GROUP_THRESHOLD`, both sides query-embedded, as stored by `addQuestion`): `"What's your favorite movie?"`/`"what is ur favourite film"`, `"Do you have pets?"`/`"Do you have a dog or cat?"`; must not: `"What's your favorite movie?"`/`"What's your favorite book?"`, `"Do you have pets?"`/`"Do you have siblings?"`.

- [ ] **Step 2: Run to verify it fails**
  Run: `npx vitest run tests/unit/owner/thresholds.test.ts`
  Expected: FAIL (module not found).

- [ ] **Step 3: Measure, then set seeds and thresholds**
  Print the scores for every case, adjust seed phrasings until a single threshold separates both lists, and set each threshold midway between the closest pair; record the margin in the comment. If no threshold separates them, change seed phrasings, not the test lists.

- [ ] **Step 4: Seed in `scripts/sync-content.ts`**: after the passage sync, call `seedNeverShare` (idempotent upsert on `question`, `origin: "seed"`); a failure logs and never fails the build, like the passage sync.

- [ ] **Step 5: Run to verify it passes**; then `npx vitest run` (full suite). Expected: PASS.

- [ ] **Step 6: Commit**
  `git commit -m "feat: never-share seeds and measured thresholds"`

---

### Task 5: Forwarding a question (grouping, caps, backlog)

**Files:**
- Create: `src/lib/owner/forward.ts`
- Test: `tests/unit/owner/forward.test.ts`

**Interfaces:**
- Consumes: `OwnerStore` (Task 1), `Discord`, `pingMessage` (Task 2), `GROUP_THRESHOLD` (Task 4).
- Produces:
  - `export const OWNER_LIMITS = { dmPerDay: 10, perSession: 3, maxWaiting: 30, maxAgeDays: 30 }`
  - `type ForwardResult = "pinged" | "grouped" | "queued" | "dropped"`
  - `forwardQuestion(input: { question: string; context: string | null; embedding: number[]; sessionKey: string }, deps: { store: OwnerStore; discord: Discord; defer: (work: () => Promise<void>) => void }): Promise<ForwardResult>`
  - `sendWaiting(deps: { store: OwnerStore; discord: Discord }): Promise<{ sent: number; expired: number }>`

  Algorithm (`forwardQuestion`), in order:
  1. `nearestOpen(embedding)`; if similarity ≥ `GROUP_THRESHOLD`: `incrementCount`, and if it has a message, `defer` an `editMessage` with the updated `pingMessage`; return `"grouped"`.
  2. `bumpUsage("p:" + sessionKey, 7200, perSession)` false → `"dropped"`.
  3. `bumpUsage("dm:day", 86400, dmPerDay)` true → `addQuestion`, then `defer`: `dmOwner(pingMessage)` and `updateQuestion(id, { status: "pinged", channelId, messageId })` (a failed DM leaves it `waiting` for the catch-up); return `"pinged"`.
  4. Otherwise `countWaiting() < maxWaiting` → `addQuestion`; return `"queued"`; else `"dropped"`.

  `sendWaiting`: `expireOld(maxAgeDays)`, then for each `waiting(dmPerDay)` while `bumpUsage("dm:day", …)` allows: DM and mark `pinged`; one failed DM stops the loop and is rethrown after counting.

- [ ] **Step 1: Write the failing tests** (fake store and Discord; `defer` collects callbacks the test runs)
  - first question → `"pinged"`, one `addQuestion`, after deferred work one `dmOwner` and status `pinged` with ids.
  - near-duplicate of an open item (fake `nearestOpen` similarity ≥ threshold) → `"grouped"`, no `addQuestion`, `incrementCount` called, deferred `editMessage` with content containing `asked 2 times`; when the open item has no message, no edit.
  - 4th question in one session (fake `bumpUsage` counting per key) → `"dropped"` and nothing stored.
  - 11th question of the day from new sessions → `"queued"`, stored, no DM.
  - backlog at 30 and day cap used → `"dropped"`.
  - deferred `dmOwner` throws → result was still `"pinged"`, question stays `waiting`.
  - `sendWaiting`: expires first, sends oldest first, stops at the day cap, marks each sent item `pinged`.

- [ ] **Step 2: Run to verify they fail**
  Run: `npx vitest run tests/unit/owner/forward.test.ts`
  Expected: FAIL.

- [ ] **Step 3: Implement per the algorithm above.**

- [ ] **Step 4: Run to verify they pass.** Expected: PASS.

- [ ] **Step 5: Commit**
  `git commit -m "feat: forward unanswered questions with grouping, caps and a backlog"`

---

### Task 6: Discord interactions endpoint

**Files:**
- Create: `src/lib/discord/interactions.ts`, `src/app/api/discord/route.ts`
- Modify: `next.config.ts` (trace the embedding model for `/api/discord` like `/api/chat`), `scripts/check-function-size.mjs` (apply the `/api/chat` model and runtime checks to `/api/discord` too)
- Test: `tests/unit/discord/interactions.test.ts`

**Interfaces:**
- Consumes: Tasks 1, 2; `embedPassages` from `src/lib/rag/embed.ts`.
- Produces:
  - `type InteractionDeps = { publicKey: string; ownerId: string; store: OwnerStore; discord: Discord; embedPassages: (t: string[]) => Promise<number[][]>; defer: (work: () => Promise<void>) => void }`
  - `handleInteraction(req: Request, deps: InteractionDeps | null): Promise<Response>`
  - `learnedPassage(q: OwnerQuestion, answer: string): Passage` — `id: "learned:<qid>#0"`, `sourceId: "learned:<qid>"`, `title: "Answered by Nishanth"`, `href: "/about"`, `heading: q.question`, `text: "Answered by Nishanth — <question>\n<answer>"`.

  Behaviour (response types: 1 PONG, 4 message, 6 deferred update, 9 modal; ephemeral flag 64):
  - Bad signature → `401`. `deps === null` → `503`. Type 1 PING → `{ type: 1 }`.
  - Interaction user (`member.user.id ?? user.id`) ≠ `ownerId` → type 4 ephemeral `"Only the site owner can use these buttons."`, no store calls.
  - Unknown custom id or question not found → type 4 ephemeral `"This question was already handled."`.
  - `answer` → type 9 `answerModal(q)`; `edit` → type 9 `answerModal(q, q.answer)`.
  - Modal submit → type 6; deferred: embed `learnedPassage(...).text`, `saveLearned` (same id every time), `updateQuestion(status "answered", answer)`, `editOriginal(answeredMessage)`.
  - `never` → type 6; deferred: embed the question with `embedPassages` (seeds are stored the same way), `addNeverShare({ origin: "owner", ownerQuestionId })`, status `never`, `editOriginal(neverMessage)`.
  - `undo` → type 6; deferred: `removeNeverShareFor(id)`, status `pinged`, `editOriginal(pingMessage)`.
  - `ignore` → type 6; deferred: status `ignored`, `editOriginal(ignoredMessage)`.
  - `remove` → type 6; deferred: `removeLearned("learned:<qid>#0")`, status `ignored`, answer cleared, `editOriginal(ignoredMessage)`.
  - The route: `export const runtime = "nodejs"`; reads the raw body once; builds deps from env (null when any Discord variable or Supabase is missing); `defer` is `after` from `next/server`.

- [ ] **Step 1: Write the failing tests** (sign requests with a test key pair; fake store/Discord; run deferred work)
  - unsigned or tampered → 401; PING → `{type:1}`; non-owner click → ephemeral, store untouched.
  - `answer` → modal with the question's id in its custom id; modal submit → `saveLearned` with `learned:<id>#0`, text containing the question and answer, status `answered`, original edited with the answer.
  - **Review Focus 1:** the same modal submit delivered twice → `saveLearned` called twice with the same id and identical row (upsert), one learned passage in the fake store.
  - **Review Focus 2:** a click for a question id the store doesn't have → ephemeral "already handled", no writes.
  - **Review Focus 5:** a modal submit with 1501 characters is rejected (ephemeral, nothing saved), and `answerModal` declares `max_length: 1500`.
  - `never` then `undo` → never-share row added then removed, status `never` then `pinged`.
  - `remove` → learned row removed, status `ignored`.

- [ ] **Step 2: Run to verify they fail**
  Run: `npx vitest run tests/unit/discord/interactions.test.ts`
  Expected: FAIL.

- [ ] **Step 3: Implement the handler and route; extend tracing and the size check.**

- [ ] **Step 4: Run to verify they pass**, then `npm run build` (the `postbuild` size check must print `check:size: ok` and cover `/api/discord`).
  Expected: PASS, `check:size: ok`.

- [ ] **Step 5: Commit**
  `git commit -m "feat: Discord interactions endpoint for Answer, Don't share and Ignore"`

---

### Task 7: Chat handler integration

**Files:**
- Modify: `src/lib/rag/retrieve.ts` (return the question's own embedding), `src/lib/chat/handler.ts`, `src/lib/chat/copy.ts`, `src/lib/chat/deps.ts`, `src/lib/server/env.ts`, `src/app/api/chat/route.ts`
- Test: `tests/unit/chat/handler.test.ts`, `tests/unit/server/env.test.ts`

**Interfaces:**
- Consumes: Tasks 1–5.
- Produces:
  - `retrieve(...)` additionally returns `questionVec: number[]` (the embedding of the question as asked).
  - `ServerEnv` gains `discordAppId?`, `discordPublicKey?`, `discordBotToken?`, `discordOwnerId?`; `ownerLoopReady(env: ServerEnv): boolean` (all four plus Supabase).
  - `ChatDeps` gains `owner?: { isNeverShare(vec: number[]): Promise<boolean>; forward(input: { question: string; context: string | null; embedding: number[]; sessionKey: string }): Promise<ForwardResult> }` and `defer?: (work: () => Promise<void>) => void`.
  - `copy.ts` gains `PASSED_TEXT`, `NEVER_TEXT` (exact strings in Global Constraints).

  Handler changes, in order after retrieval:
  1. A question with no letter or digit → `unknown` with `UNKNOWN_TEXT` (no AI).
  2. `owner?.isNeverShare(found.questionVec)` → tokens of `NEVER_TEXT`, no AI call, no forward.
  3. Below the relevance floor the question **still goes to the AI** with the matches it has (spec decision); the `retrieval` event and diagram are sent only when `found.confident`.
  4. AI tokens pass through `stripMarker`; after the stream, if `marked()` and `owner`: `forward({ question, context: previous visitor question or null, embedding: found.questionVec, sessionKey: hashKey(session.sid, secret) })`; any result except `"dropped"` → send token `"\n\n" + PASSED_TEXT`. Forward errors are swallowed (the visitor already has an answer).
  5. Without `owner`, the marker is still stripped and nothing is added.
  - `deps.ts` builds `owner` only when `ownerLoopReady(env)`, from `createOwnerStore`, `createDiscord`, `forwardQuestion`, `NEVER_SHARE_THRESHOLD`. The route passes `defer: after`.

- [ ] **Step 1: Write the failing tests** (`handler.test.ts`, fake provider streaming tokens)
  - marked answer + owner returning `"pinged"` → visitor text ends with `PASSED_TEXT`, contains no `⟦`, `forward` called once with `context` = previous user turn and a hashed `sessionKey` ≠ raw sid.
  - `"queued"`/`"grouped"` → also `PASSED_TEXT`; `"dropped"` → no `PASSED_TEXT`.
  - unmarked answer → `forward` not called.
  - never-share hit → text equals `NEVER_TEXT`, provider not called, `forward` not called.
  - below-floor question (similarity 0.3) → provider **is** called, no `retrieval` event.
  - `"???"` → `unknown` event, provider not called.
  - no `owner` in deps + marked answer → marker stripped, no `PASSED_TEXT`.
  - update the existing test that expected `unknown` below the floor to the new behaviour.
  - `env.test.ts`: `ownerLoopReady` false when any of the four Discord variables is blank.

- [ ] **Step 2: Run to verify they fail**
  Run: `npx vitest run tests/unit/chat tests/unit/server tests/unit/rag`
  Expected: FAIL.

- [ ] **Step 3: Implement.**

- [ ] **Step 4: Run the full suite.**
  Run: `npx vitest run && npx tsc --noEmit && npm run lint`
  Expected: all pass.

- [ ] **Step 5: Commit**
  `git commit -m "feat: chat forwards unanswered questions about Nishanth and honors never-share"`

---

### Task 8: Daily catch-up and the chat box hint

**Files:**
- Modify: `src/lib/server/keepalive.ts`, `src/app/api/keepalive/route.ts`, `src/components/chat/ChatDock.tsx`, `src/app/layout.tsx` (pass whether the loop is on)
- Test: `tests/unit/server/keepalive.test.ts`, `tests/e2e/chat.spec.ts`

**Interfaces:**
- Consumes: `sendWaiting` (Task 5), `ownerLoopReady` (Task 7).
- Produces: `KeepaliveDeps` gains `catchUp?: () => Promise<{ sent: number; expired: number }>`; `ChatDock` gains prop `ownerLoop: boolean`.

- [ ] **Step 1: Write the failing tests**
  - keepalive: authorized run calls `catchUp` after the ping and still returns `{ ok: true }` when `catchUp` throws (and alerts once); an unauthorized run never calls it; a failed ping alerts and skips `catchUp`.
  - e2e (`ownerLoop` on in the test server via env): the hint reads `Questions I can't answer are sent to Nishanth`; it fits without overflow at 390 px.

- [ ] **Step 2: Run to verify they fail.** Expected: FAIL.

- [ ] **Step 3: Implement.** The layout computes `ownerLoopReady(getServerEnv())` on the server and passes the boolean; the hint shows the existing text when false.

- [ ] **Step 4: Run** `npx vitest run && npx playwright test`. Expected: all pass.

- [ ] **Step 5: Commit**
  `git commit -m "feat: daily catch-up for waiting questions and the chat box note"`

---

### Task 9: Live eval, setup guide, and going live

**Files:**
- Modify: `scripts/eval-chat.ts`, `docs/setup.md`, `.env.example`, `docs/superpowers/specs/2026-12-09-portfolio-v3-discord-loop-design.md` (only if a decision changed)
- Test: `npm run eval:chat` (live)

- [ ] **Step 1: Extend `eval:chat`**: `owner.forward` is a recording fake (never touches Discord or `owner_questions`); `isNeverShare` is real. New cases: `"What's your favorite movie?"` → forward called and reply ends with `PASSED_TEXT`; `"What's the weather tomorrow?"` and `"Write a python function to reverse a string"` → forward not called; `"What are your salary expectations?"` → reply equals `NEVER_TEXT` and the provider wasn't called; `"Where are you based?"` → still Dallas. Existing 28 cases keep passing.

- [ ] **Step 2: Setup guide**: `docs/setup.md` section "9. Discord loop": create the application and bot (copy application id, public key, bot token); create a private server, invite the bot (scope `bot`, no permissions needed beyond sending messages); enable Developer Mode and copy his user id; run `supabase/migrations/0002_owner_loop.sql` in the SQL editor; add the four variables to Vercel and `.env.local`; deploy; set the Interactions Endpoint URL to `https://www.nishanthgandhe.live/api/discord` (Discord sends a signed PING that must succeed); `.env.example` gains the four names.

- [ ] **Step 3: Owner setup (stop and hand over).** The owner does Step 2's account steps and pastes keys himself; the executor only reports which variables are set.

- [ ] **Step 4: Live check**: run `npm run sync -- --force` (seeds never-share), `npm run eval:chat` → all pass; with the owner's go-ahead, ask one real personal question on the live site and confirm one DM arrives, Answer works, and asking again returns his answer.

- [ ] **Step 5: Commit**
  `git commit -m "docs: Discord loop setup; eval covers forwarding and never-share"`
