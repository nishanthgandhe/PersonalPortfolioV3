# Portfolio V3, Plan 3: the ask-the-owner loop on Discord — design

Builds on [2026-12-06-portfolio-v3-design.md](2026-12-06-portfolio-v3-design.md) §9 (decided there) and §10 (bot protection). Where this document and §9 differ, this document wins.

## Intent

The chat on nishanthgandhe.live answers only from Nishanth's notes. When a visitor asks something about him that the notes don't cover, the chat should keep improving from what people actually ask, without him editing files: it passes the question to him on Discord, and his reply becomes something the chat knows. He also wants a one-tap way to say "never share this" so he isn't asked again.

Success: he answers from his phone in a couple of taps, the next visitor who asks something similar gets his answer, and nothing about this can flood his phone or make a visitor wait.

## Goals

- Ping Nishanth on Discord about in-scope questions the notes can't answer.
- **Answer** → his words become a learned note, searchable immediately (no deploy).
- **Don't share** → that topic gets "I don't know" from then on, with no pings.
- **Ignore** → closes that one question; nothing learned, nothing blocked. (Kept deliberately: "Don't share" is broad and permanent and would over-block nearby questions if used on junk; Ignore is narrow.)
- He can fix or remove an answer, and undo a "Don't share", from Discord.

## Non-goals

- The visitor never waits. The chat replies immediately ("I don't know that one yet. I've passed your question to Nishanth, so the answer may be here next time.") and the conversation continues normally.
- The original visitor is not told when he answers. Nothing identifying them is stored, so there is no way to reach them; they see the answer if they ask again.
- No model training. "Learning" is new searchable notes (spec §9.10).
- No admin web page or login on the site. Discord is the whole admin surface (plus the Supabase dashboard as a backstop).
- No always-on bot process.

## Anti-goals

- Pings about off-topic requests, prompt-injection attempts, small talk, or questions the notes already answer.
- A bot (or one curious person) able to fill his DMs.
- Any visitor text treated as an instruction, in the chat or in Discord.
- Storing IPs, user agents, or anything else identifying a visitor next to their question.

## Constraints

- $0 to run. Vercel Hobby, Supabase free tier, a free Discord application.
- Everything lives in the existing Next.js 16 app on Vercel. Vercel Hobby allows one cron run per day per job; the existing daily `/api/keepalive` cron is the only scheduled hook.
- Embeddings are the existing `Xenova/bge-small-en-v1.5` (384 dims) used for content; the model can take several seconds on a cold start.
- Discord requires an interaction response within 3 seconds (deferred responses and follow-ups allowed after that).
- Secrets never reach the client and are never printed. The owner creates the Discord application and pastes keys himself.

## Approaches

1. **Interactions handled by the site (chosen).** The bot DMs him via Discord's REST API with buttons; Discord POSTs each button press and form submission to a new route on the site (`/api/discord`), which verifies Discord's signature. Free, nothing extra to host, answering works from the phone in a couple of taps.
2. **Always-on gateway bot.** Could read plain DM replies, but needs a 24/7 process, which isn't reliably free, and a second thing to host. Rejected.
3. **Notify-only webhook + an admin page on the site.** Discord only notifies; answering happens on a logged-in page of the site. Means building auth and an admin UI, more surface to get wrong. Rejected.

## Design

### Deciding when to ping (decided)

A question is pinged only when **all** hold:

1. It reached the AI (not small talk, not a cached suggested answer, not rate-limited). *(Claude's call, from the builder check: questions below the relevance floor now go to the AI too, with whatever notes matched, instead of the canned "I don't know". Measured: the questions this loop exists for score lowest against the notes ("What's your favorite movie?" 0.456, "favorite book" 0.514), while off-topic requests already clear the floor ("weather" 0.518, "write a python function" 0.546), so the floor filters out the wrong things. The cost is a few more AI calls inside the existing daily budget, which is negligible at about 10 visitors a month. Empty or symbol-only messages still skip the AI.)*
2. The AI marked it as *about Nishanth but not in the notes*. The system prompt gains a rule: in that case, answer with the usual "I don't know" wording and end the reply with an exact marker (e.g. `⟦ask-owner⟧`). Off-topic refusals and injection attempts don't get the marker. The server strips the marker from the token stream before it reaches the visitor (holding back a short tail of the stream so a marker split across tokens is never shown). If a fallback model forgets the marker, the result is no ping, which is the safe failure.
3. It doesn't match the never-share list (checked **before** the AI call, see below).
4. It doesn't match a learned answer closely enough to have been answered (learned answers are ordinary passages, so retrieval already brings them to the AI; a marker on such a question means the answer didn't cover it).

When the marker is present, the visitor's reply ends with the "passed to Nishanth" line instead of the generic "Try asking about…" text.

### Never share (decided)

- A table of topics, each an example question plus its embedding.
- Checked right after the question is embedded for retrieval, before any AI call. A close enough match (builder sets the threshold from measurements; similar to how the relevance floor was set) replies with the plain "I don't know about that" text: no AI call, no "passed to Nishanth" line, no ping.
- **Seeded** with the topics he named as private: salary expectations, home address, age, relationships, religion, politics, immigration/visa status. Several phrasings each, so the seed catches common wordings. *(Claude's call:)* seed phrasings are measured so they don't block what he chose to share: "Where are you based?" must still answer with the Dallas area, and contact, GPA and phone questions must still answer (the existing eval cases guard this).

### Waiting questions and grouping (decided)

- A table of pending questions: text, embedding, the previous visitor question for context (so "what about the second one?" makes sense in Discord), a count, a status (`waiting`, `pinged`, `answered`, `never`, `ignored`), the Discord message id, timestamps.
- A new marked question that closely matches an open (`waiting`/`pinged`) one increments that item's count and edits its DM ("asked 3 times") instead of sending a new DM.
- An `ignored` item doesn't suppress future pings (Ignore is narrow by design); an item asked again after being ignored creates a new pending item.

### Limits (decided)

- At most **10 DMs a day** in total (spec §9.9). Past the cap, items are stored as `waiting` with no DM.
- At most **3 pinged questions per chat session**, so one visitor (or one bot past Turnstile) can't use up the day. *(Claude's call:)* a marked question past this cap is **not stored**, and the visitor gets the plain "I don't know" text, not the "passed to Nishanth" line, so the reply stays true.
- *(Claude's call:)* the `waiting` backlog holds at most **30** items; items older than **30 days** that were never sent expire. The visitor still saw an honest reply (the question was stored when they asked). This keeps the daily catch-up from spending weeks on a backlog a bot filled.
- The existing Turnstile check, rate limits and LLM budget (§10) apply unchanged.
- **Daily catch-up:** the existing daily keep-alive cron also sends DMs for `waiting` items, oldest first, within that day's cap. No separate cron.

### The Discord messages (decided)

- **Ping DM:** the visitor's question as plain text (quoted, never formatted as a command or link-expanded), the previous question for context if there was one, how many times it was asked, and three buttons: **Answer**, **Don't share**, **Ignore**.
- **Answer** opens a Discord form (modal) with one long text box. The placeholder asks him to answer in full sentences, the way he'd tell someone, since the chat quotes and paraphrases it. On submit the DM updates to show his answer, with **Edit** and **Remove** buttons.
  - **Edit** reopens the form prefilled with his answer; saving re-embeds it.
  - **Remove** deletes the learned answer and marks the item `ignored`.
- **Don't share** adds the question to the never-share list, marks it `never`, and updates the DM with an **Undo** button.
- **Ignore** marks it `ignored` and updates the DM (buttons removed).
- Only interactions from his Discord user id count; anything else gets a short ephemeral "not allowed" and changes nothing. Every request's Ed25519 signature is verified before anything else.
- Work that can exceed 3 seconds (embedding on a cold start, database writes) is acknowledged with a deferred response and finished after it (Next.js `after()`), then the original message is edited.

### Learned answers (decided)

- Stored as rows in the existing `passages` table with `origin = 'learned'` (the content sync already never touches these). Text is the question and his answer; the source chip reads "Answered by Nishanth" and links to the About page.
- Searchable the moment he submits; no deploy.
- The Supabase dashboard remains a backstop for bulk cleanup; Discord's Edit/Remove is the normal way. (Editing text directly in the dashboard wouldn't re-embed it, which is why Edit lives in Discord.)

### Visitor-facing copy (decided)

- A one-line note under the chat box: questions the chat can't answer are passed to Nishanth (spec §9.1), so visitors know their question text may be read. No other change to the UI.

### Setup (owner)

- Create a Discord application with a bot; copy the application id, public key and bot token; set the site's `/api/discord` as the Interactions Endpoint URL.
- Create a private Discord server with just him and the bot (a bot can only DM someone it shares a server with); copy his own user id.
- Add the four values to Vercel's environment and `.env.local`. `docs/setup.md` gets a step-by-step section.
- With the variables unset, the loop is off: the chat behaves as today, with the generic "I don't know" text and no pings.

### Testing (decided)

- Unit tests with Discord and the database faked: signature verification, owner-only interactions, marker stripping across token boundaries, the ping decision, grouping, both caps, never-share matching, learned-answer write/edit/remove.
- `eval:chat` fakes the Discord notifier, so running it never DMs him or uses the daily cap. It gains live cases: a personal unknown ("favorite movie") is marked; off-topic ("weather", "write code") is not; a seeded never-share topic ("salary") replies with no AI call; a learned answer is used once added (with cleanup).

## Left to the builder

- Exact marker text, similarity thresholds (never-share match, pending grouping), measured on real embeddings and recorded with the measurements.
- Table and column names, migration details, RLS (same pattern as `0001_chat.sql`: RLS on, no policies, service role only).
- Message wording in Discord, within the decisions above.
- How the alert webhook used by the keep-alive relates to the bot (may stay as is).
