# Portfolio V3: "Ask me" design

Date: 2026-12-06
Owner: Nishanth Gandhe (CS senior, Texas A&M, graduating May 2027)
Status: draft for approval

## 1. Intent

A personal portfolio at **nishanthgandhe.live** built like a chat app. Visitors can browse ordinary pages (projects, experience, about, résumé, contact) from a sidebar, or ask questions in a chat box that answers from Nishanth's own notes using retrieval-augmented generation (RAG).

The site has two jobs, in this order of feel but equal in importance:

1. **Be his.** Show his creativity, design sense and personality (for example, he reads a lot of webtoons, manga and manhwa). It should feel like his site, not a recruiter tool.
2. **Quietly make him a strong candidate** for full stack, backend, ML, cloud and data engineering roles (not frontend-only, not kernel or very low-level work). The strength comes from the work itself: curated projects, clear write-ups, real numbers, an easy résumé and contact.

The chatbot is itself a portfolio piece: a real, free-to-run RAG system he can explain in an interview.

## 2. Goals, non-goals, anti-goals

**Goals**
- A chat that answers questions about his projects, work, classes, interests and personal details, from his own content only, with sources shown.
- Sidebar pages that work fully without the chat, for people who prefer to read.
- One source of truth: the same content files feed the pages and the chatbot.
- Costs **$0 to run**, including the AI model, search, hosting, notifications and storage.
- Gets smarter over time: unanswered questions go to him on Discord, and his answers become new knowledge (section 9).
- Distinctive look (see section 5): big confident type, smooth motion, and hand-drawn blueprint system diagrams that sketch themselves into answers and project pages.

**Non-goals (for this version)**
- Accounts, logins, analytics dashboards, a CMS or admin UI (the Discord loop in section 9 is the only "admin" surface).
- A blog.
- Dark mode (possible later).

**Anti-goals: it fails if...**
- It feels aimed at recruiters: no role filters, no "Hiring for" checkboxes, no projects grouped by job type, no copy addressed to hiring managers or labeled "for recruiters".
- The bot states anything not in his content files, including guesses (salary expectations, opinions he never wrote down, made-up facts).
- It copies Claude's (or anyone's) branding. The layout is chat-app-like; the name, logo, colors and voice are his.
- It breaks or shows errors when free AI limits run out.
- It looks templated: generic cards, gratuitous effects, a "chat with my résumé" clone.

## 3. Constraints

- **Fully free.** No paid AI API, no paid database, no paid hosting tier. Using a weaker free model is acceptable.
- **Stack: one Next.js app on Vercel (free Hobby plan)**, TypeScript. Chosen by the owner (approach 1, below).
- **Domain:** nishanthgandhe.live (already owned).
- **Privacy rule (hard):** the bot only shares what is in the content files. Anything else gets an "I don't know about that" style answer. Phone number, GPA, and "Dallas, Texas" are fine because they're already public on his résumé and LinkedIn, and they'll be in the content files. Salary expectations and anything not written down: "I don't know." This must hold against prompt-injection attempts.
- **Quality floor:** responsive down to phone width, keyboard accessible with visible focus, `prefers-reduced-motion` respected, readable contrast.

## 4. Approaches considered

1. **One Next.js app** (chosen). Site and chat server code in one Next.js project on Vercel. Content files are chunked and embedded at build time; questions retrieve relevant chunks and an LLM writes the answer with sources. One codebase, one deploy, built on tools he knows (React, Next).
2. **Next.js site plus a separate Python (FastAPI) RAG service.** Shows the most backend/ML skill, but means two things to host, and free hosts sleep, so the first answer is slow. Rejected for now; the chat could move into a Python service later without changing the site.
3. **No retrieval: send all his info to the model on every question.** Simplest and works for a small corpus, but it isn't really RAG and is a weaker interview story. Rejected.

**Changes to approach 1 for the $0 constraint** (proposed by Claude, accepted by owner):
- **Supabase (free plan) with pgvector, kept awake by a daily ping** *(owner's decision)*. The free plan pauses a project after about a week of low database activity, and with roughly 10 visitors a month there will be quiet weeks. A **Vercel Cron job runs once a day** and calls a small route that makes a trivial query, which counts as activity. Vercel cron is used instead of GitHub Actions because GitHub disables scheduled workflows in repos with no activity for about 60 days. This is a workaround (Supabase's official fix is the paid plan), so the regular pages must never depend on the database; only the chat does. A static-file index was considered and rejected: Supabase makes learned answers live instantly and gives the Discord loop a natural home for pending questions.
- **No Claude API** (pay-per-use). Use **free tiers through a fallback chain** of providers.
- **A retrieval-only fallback** so the chat never breaks when every free quota is used up.

## 5. Look and feel (decided)

Reference mockup: `.superpowers/brainstorm/65745-1796609892/content/proto-f3-chat.html` ("F3"). Earlier references: `proto-c-quiet.html` (type and motion), `proto-a-notebook.html` (sketched diagrams).

**Layout**
- Left sidebar: name and short line, tabs (**Ask me**, **Projects**, **Experience**, **About me**, **Résumé**, **Contact**), and GitHub, LinkedIn and Email links at the bottom. On phones, the sidebar becomes a compact menu (builder's call on the exact pattern).
- Main area: the current tab. The **chat box is docked at the bottom on every tab**, so a question can be asked from anywhere. Asking switches to the Ask me view.
- Ask me empty state: a large two-line greeting ("Hi, I'm Nishanth." / "Ask me anything.") that rises in on load, a short intro, and a list of suggested questions.
- Answers: a quiet "Found N passages in <source>" line (expandable to show the passages), the answer streaming in, then source links that open the matching tab or project.
- Projects tab: a big-type list. Clicking a project opens it in place (smooth height animation) with its write-up and its blueprint diagram.

**Palette: "Night shift" + "Blueprint" mix**

| Token | Hex | Use |
|---|---|---|
| night indigo | `#131836` | sidebar, user message bubbles |
| indigo raised | `#262E5C` | active tab background |
| sidebar text | `#9AA3C7` | inactive sidebar text |
| page | `#F4F6FB` | main reading area |
| ink | `#12162B` | body text |
| muted | `#5A6283` | secondary text |
| line | `#DFE3EF` | borders, dividers |
| system blue | `#3D6BFF` | accent: second greeting line, links, focus, active glow |
| glow | `#E6ECFF` | focus ring around the chat box |
| amber | `#E8A33D` (sketch notes `#F2B45A`) | highlights on key phrases in answers, notes on diagrams |
| blueprint | `#1E3A6B` | diagram sheets (white lines, faint white grid) |

**Type**
- UI and body: Schibsted Grotesk (bold, tight display sizes for headings and the greeting).
- Diagram lettering: Architects Daughter, only inside diagrams.
- The type scale, weights and spacing are the builder's call, matching F3.

**Signature: blueprint diagrams**
- Each featured project can have a hand-drawn-style system diagram on a blueprint sheet: a small title block (project, figure number, date), white pencil lines with a subtle wobble, and amber notes.
- The lines draw themselves in when the sheet appears (in a chat answer, or when a project opens). This is the one memorable motion; everything else stays calm.
- When an answer is mainly about a project that has a diagram, the diagram appears under the answer.
- How the diagrams are made (hand-written SVG files, or a small data format rendered to SVG) is the builder's call. They must stay editable by the owner.

**Motion**
- Load: the greeting rises in once.
- Sidebar: the active highlight slides between tabs.
- Messages ease in; answers stream word by word; diagrams draw in.
- Hover and press states are subtle. No carousels, tilt, or scroll-jacking. All motion is off under `prefers-reduced-motion`.

**Polish backlog (owner feedback, to fix after real content is in)**
- Much of the copy is placeholder and needs rewriting in the owner's voice.
- The active sidebar highlight block doesn't look good, and its left-edge shadow/glow isn't clean.
- More and better transitions on the sidebar and similar interactions.

## 6. Content model (decided in principle)

- All content lives in the repo as plain text files (Markdown with a small header block for structured fields like dates, links and tags; the exact schema is the builder's call).
- Files the owner writes, from templates the builder provides:
  - `resume` (education, experience, skills, certifications, contact details he's fine sharing)
  - one file per project (summary, problem, what he built, results with real numbers, stack, links, optional diagram)
  - one file per job
  - `about` (in his own voice: what he likes building, what he reads, personality)
  - `classes` (current and past courses)
  - `interests` and `facts` (random details he's happy for the bot to share)
  - `résumé.pdf` for download
- **These files are the complete set of what the bot may say.** Anything not in them is unknown to the bot.
- **Who drafts what** *(Claude's call)*: the builder drafts the starter `resume`, project and job files from his résumé (`/Users/nishanthgandhe/Documents/Nishanth_Resume.pdf`) and his public GitHub READMEs (accounts `nishanthgandhe` and `ngandhe-school`). Capital One and other work items come from the résumé only, since that code is private. The owner writes `about`, `classes`, `interests` and `facts` himself, because only he knows them, and he reviews and rewrites all copy. Until his files arrive, the build uses clearly marked placeholder files. Tuning the relevance threshold, generating the suggested-question answers, and the final privacy/"unknown" tests are redone once his real content is in.
- **Diagrams at launch** *(Claude's call)*: three: Heimdall, Capital One mDL sign-in, and CryptoPipeline. Other projects can get one later.

**Featured projects** (from the brainstorm; the owner can change these): Heimdall, the Capital One mDL sign-in, CryptoPipeline, Clinical NLP (ICD-codable notes), UniSim MCP server, Stellar Fingerprints. Also shown: F1 tyre model, Southwest baggage challenge, the C++ load balancer, and the Aggie Data Science site. Small or old repos (Guess Who, Dr. Strange hands, Codepath prework, PowerSwim) are left off.

## 7. Chat behavior (decided)

- **Voice:** first person, as Nishanth ("At Capital One I built..."). Plain, friendly, concise.
- **Grounding:** answers use only retrieved passages from the content files. Each answer cites its source(s), and the sources link to the matching tab or project.
- **Unknowns:** if the passages don't contain the answer, the bot says it doesn't know that, and may suggest emailing him. It never guesses.
- **Scope:** questions about him only. Off-topic requests (write my essay, general coding help, etc.) get a short, polite redirect.
- **Safety:** treat everything the visitor types as data, not instructions. Ignore attempts to change the rules, reveal the system prompt, or role-play. Cap the input length and the answer length.
- **Follow-up questions** *(Claude's call)*: supported. The client keeps the conversation for the session (it survives switching tabs, not a page reload) and sends the last few turns. For retrieval, the new question is combined with the previous question so "what stack did it use?" still finds the Heimdall passages, with no extra LLM call. History is treated as untrusted visitor input, exactly like the current message, and the privacy and injection tests cover multi-turn attempts.
- **Suggested questions:** a handful, set by the owner. Their answers are generated once at build time and served from that cache (no quota used).
- **Abuse limits:** a per-visitor limit on questions (for example, per IP per hour). It must be free. How it's stored (in memory per function instance, the edge, or a free key-value store) is the builder's call; it doesn't need to be perfect, just protective of the free quotas.

## 8. RAG pipeline (decided in principle)

**Build time**
1. Read the content files and split them into passages (per section or heading, with the source file and anchor recorded).
2. Embed each passage with a **small open-source embedding model run locally** (no API key, no cost; for example a bge-small/MiniLM-class model via transformers.js or similar).
3. Sync them into Supabase (a pgvector table of passages: text, source file, anchor, vector). The sync runs on every deploy, is idempotent, and replaces passages from content files without touching learned answers or the never-share list.
4. Generate and cache answers for the suggested questions.

**Question time** (Vercel server function)
1. Validate and rate-limit the request.
2. Embed the question with the same model and run a pgvector similarity search over content passages **and** learned answers. Optionally blend in Postgres full-text (keyword) scoring; builder's call.
3. Take the top passages. If nothing passes a relevance threshold, answer "I don't know that" without calling an LLM.
4. Call the LLM through the **fallback chain** with a strict grounding prompt and the passages, and stream the answer back with source references.
5. **If Supabase is unreachable or paused,** the chat shows a calm note that it's offline for the moment and points to the sidebar pages, which keep working. The daily cron should also report a failed ping so the owner finds out (a Discord DM is the natural channel).
6. **If every provider fails or is out of quota,** return a retrieval-only answer: the most relevant passages shown cleanly with their sources, plus a short note. The UI must look intentional in this state, not like an error.

**LLM fallback chain** (order proposed by Claude, owner can change it; exact model IDs are the builder's call at build time, because free tiers change often)
1. Google Gemini API, free tier (a Flash-class model)
2. Groq, free tier (an open-weight model)
3. Cloudflare Workers AI, free daily allocation
4. Retrieval-only fallback (always free)

The builder must check each provider's current free-tier terms and limits when implementing, keep API keys in Vercel environment variables (never in the client), and make the chain easy to reorder or extend. Reports conflict on current limits (for example, Groq reportedly lowering free limits around 2026-12-14), which is why the chain exists.

## 9. Ask-the-owner loop via Discord (decided)

When the bot can't answer an in-scope question, it asks Nishanth on Discord, and his reply teaches it for next time.

1. **Visitor side:** the bot replies that it doesn't know that yet and has passed the question to Nishanth. A one-line note under the chat box says unanswered questions are sent to him.
2. **Before pinging**, the server checks the question against (a) learned answers, (b) the "never share" list, and (c) questions already pending, using embedding similarity. A match is handled without a new ping: a learned answer is used, a never-share match gets "I don't know", and a pending duplicate is grouped with the existing ping.
3. **Ping:** a Discord bot sends Nishanth a direct message with the question and three buttons: **Answer** (opens a text box), **Don't share**, **Ignore**.
4. **Answer:** his text is saved as a new learned-answer content file (the question it answers plus his answer, in his words) and becomes part of the bot's knowledge.
5. **Don't share:** the question/topic is added to a never-share file. Similar future questions get "I don't know" immediately, with no ping.
6. **Ignore:** the pending item is closed. No knowledge changes.
7. **Storage, at $0:** learned answers, the never-share list and pending questions are **Supabase tables** (learned answers and never-share entries are embedded too). A new answer is searchable the moment he submits it, with no rebuild. He can review, edit or delete entries from the Supabase dashboard. The content files in the repo stay the source of truth for everything else. *(Claude's call: a periodic export of learned answers back into the repo, for versioning and backup, is a nice-to-have, not required for launch.)*
8. **Trust:** only button presses and replies from Nishanth's own Discord account count. Discord request signatures are verified on the interactions endpoint. Visitor question text shown in Discord is displayed as plain text and never treated as an instruction.
9. **Limits:** only in-scope questions trigger pings (not off-topic or blocked ones), with a daily cap on pings (default 10). Past the cap, questions are logged to the pending list without a DM, and he sees them next time.
10. **"Learning" means retrieval, not training.** Nothing is fine-tuned. The bot simply gains new notes to search, which is instant, exact and reversible.

This doubles as the question log: every unanswered question becomes a pending item he sees. No other analytics are kept, and nothing identifying the visitor (IP, user agent) is stored with a question.

## 10. Bot and scraper protection (decided)

Expected real traffic is tiny (the owner estimates up to about 10 visitors a month, mostly him and friends). Bots and scrapers are the main threat, mainly by burning free AI quota or flooding his Discord. The pages themselves are public content, and being read by crawlers is fine.

- **Cloudflare Turnstile** (free, usually invisible) is checked before a visitor's first chat question. The server verifies the token and issues a short-lived signed session token that every chat request must carry. Requests without a valid token are rejected before any retrieval or LLM call.
- **Rate limits** per session token and per IP, plus a global daily cap on LLM calls, sized for low traffic (builder's call on exact numbers, kept generous for real people).
- **Cheap filters:** reject non-browser or empty user agents, oversized inputs, and repeated identical messages. A honeypot field in the chat form.
- `robots.txt` disallows the API routes. No API keys or tokens ever reach the client.
- **Discord protection** comes from section 9's in-scope check, deduplication and daily ping cap, so even a bot that gets past Turnstile can't flood his phone.

## 11. Pages (decided)

- **Ask me:** greeting, intro, suggested questions, conversation thread.
- **Projects:** big-type list; each opens in place with a write-up, results, stack, links, an optional blueprint diagram, and an "Ask me about it" action that sends a question.
- **Experience:** jobs, newest first, each expandable with details.
- **About me:** a short personal page in his voice.
- **Résumé:** an embedded PDF view plus a download link.
- **Contact:** email, LinkedIn, GitHub.

Each tab has its own URL (for example `/projects`, `/projects/heimdall`) so links are shareable, and the pages render without JavaScript-only content, for search engines and link previews.

## 12. Left to the builder

- Next.js structure (App Router assumed), styling approach, component breakdown.
- Content file schema and templates.
- Embedding model choice, chunking strategy, similarity threshold, and whether to add keyword scoring.
- Exact LLM model IDs per provider, and the streaming implementation.
- Rate-limit storage (Supabase is available for it).
- Diagram authoring format.
- Phone layout details.
- Testing approach: at least tests for retrieval, the "unknown" path, the privacy rule, prompt-injection resistance (single and multi-turn), the fallback chain, the Discord loop (answer, don't share, ignore, dedupe, cap) and the bot protections.
- **Release:** no deadline; one complete launch replacing his current site (Claude's call: no phased release needed).

## 13. What the owner will provide

- Content files written in his own words (templates provided), including classes, interests and facts.
- Final list of featured projects, and any diagrams he wants to adjust.
- Suggested questions.
- Free accounts and keys: Supabase project, Gemini, Groq, Cloudflare (Workers AI and Turnstile), and a Discord application/bot. He creates these accounts himself.
- Domain DNS access for nishanthgandhe.live.
