# Portfolio V3, Plan 1: Site, content and chat UI — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship the "Ask me" portfolio as a working Next.js site: sidebar pages built from content files, blueprint diagrams, and the full chat interface talking to a stub `/api/chat` that answers with the spec's calm "offline" state.

**Architecture:** One Next.js App Router app. Content lives as Markdown + frontmatter in `content/`, validated by zod at build time and rendered server-side so every page works without JavaScript. A client `ChatProvider` in the root layout holds the conversation so it survives tab switches; it speaks a newline-delimited JSON event protocol (`src/lib/chat/protocol.ts`) that Plan 2's real RAG backend will implement unchanged.

**Tech Stack:** Next.js 16 (App Router, TypeScript), CSS Modules + global tokens, `next/font/google`, gray-matter, zod, marked, Vitest + Testing Library, Playwright + @axe-core/playwright. npm. Node 22.

**Spec:** `docs/superpowers/specs/2026-12-06-portfolio-v3-design.md` (read it first). Visual reference: `.superpowers/brainstorm/65745-1796609892/content/proto-f3-chat.html`.

**Follow-on plans (not this one):** Plan 2: RAG backend (Supabase pgvector, ingestion, retrieval, LLM fallback chain, retrieval-only fallback, Turnstile and rate limits, daily keep-alive cron). Plan 3: Discord ask-the-owner loop. Deployment to Vercel happens at the end of Plan 2 with the owner's accounts.

## Global Constraints

- Runs at $0: no paid service, library or font.
- Own branding only: never Claude's/Anthropic's name, logo, colors or the `#D97757` accent.
- No recruiter-targeted UI: no role filters, "Hiring for" checkboxes, job-type grouping, or copy addressed to hiring managers or labeled "for recruiters".
- Palette tokens, exact hex: night indigo `#131836`, indigo raised `#262E5C`, sidebar text `#9AA3C7`, page `#F4F6FB`, ink `#12162B`, muted `#5A6283`, line `#DFE3EF`, system blue `#3D6BFF`, glow `#E6ECFF`, amber `#E8A33D`, sketch notes `#F2B45A`, blueprint `#1E3A6B`.
- Fonts: Schibsted Grotesk (UI and body); Architects Daughter only inside diagrams.
- Greeting copy, exact: "Hi, I'm Nishanth." / "Ask me anything."
- Tabs, in order: Ask me (`/`), Projects (`/projects`), Experience (`/experience`), About me (`/about`), Résumé (`/resume`), Contact (`/contact`).
- Every page's content renders server-side (readable with JavaScript disabled).
- Responsive down to 390px wide with no horizontal scroll; visible keyboard focus; all motion off under `prefers-reduced-motion: reduce`.
- No carousels, tilt or scroll-jacking. The one memorable motion is diagrams drawing in.
- Content files in `content/` are the single source of truth; nothing about Nishanth is hard-coded in components.
- Every fact in starter content comes from `/Users/nishanthgandhe/Documents/Nishanth_Resume.pdf` or public READMEs of GitHub accounts `nishanthgandhe` / `ngandhe-school`; anything else is a marked placeholder.
- Commit messages end with: `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`

## Review Focus

1. **A stream chunk splits a JSON event mid-line** (or several events arrive in one chunk): the client must still yield each event exactly once. Pinned in Task 7.
2. **Visitor navigates to another tab while an answer is streaming:** the answer keeps streaming and is all there on return to Ask me. Pinned in Task 8.
3. **JavaScript disabled or slow to load:** project, experience and about text is still readable and links work. Pinned in Task 9.
4. **A content file is missing a required field or two projects share a slug:** the build fails with the file name in the message, not a blank page. Pinned in Task 2.
5. **Long words, long titles or a long answer on a 390px phone:** no horizontal scroll, text wraps. Pinned in Task 9.

---

## File structure

```
content/                       source of truth (owner edits these)
  _templates/                  project.md, job.md, note.md templates
  resume.md  about.md  classes.md  interests.md  facts.md  suggested-questions.md
  projects/<slug>.md           one per project
  jobs/<slug>.md               one per job
public/
  diagrams/<slug>.svg          blueprint diagram strokes (owner-editable)
  resume.pdf
src/lib/content/schema.ts      zod schemas + types
src/lib/content/load.ts        loaders (server only)
src/lib/chat/protocol.ts       request/event types shared with Plan 2
src/lib/chat/stream.ts         NDJSON stream parser + message reducer
src/styles/tokens.css          palette, type scale, motion tokens
src/app/layout.tsx             fonts, shell (sidebar + main + chat dock), pencil filter
src/app/page.tsx               Ask me
src/app/projects/page.tsx, src/app/projects/[slug]/page.tsx
src/app/experience/page.tsx, about/page.tsx, resume/page.tsx, contact/page.tsx
src/app/api/chat/route.ts      Plan 1 stub (offline event)
src/app/robots.ts
src/components/shell/          Sidebar.tsx, MobileNav.tsx (+ .module.css)
src/components/diagram/        BlueprintSheet.tsx (+ .module.css)
src/components/projects/       ProjectList.tsx (+ .module.css)
src/components/chat/           ChatProvider.tsx, ChatDock.tsx, ChatThread.tsx, AssistantMessage.tsx, Greeting.tsx
tests/unit/                    Vitest
tests/e2e/                     Playwright
```

---

### Task 1: Scaffold the project

**Files:**
- Create: Next.js app at repo root, `vitest.config.ts`, `playwright.config.ts`, `tests/unit/smoke.test.ts`, `tests/e2e/smoke.spec.ts`
- Modify: `.gitignore`

**Interfaces:**
- Produces: `npm run dev`, `npm run build`, `npm test` (vitest run), `npm run e2e` (playwright test). Playwright starts `npm run build && npm run start` on port 3100 as its webServer.

- [ ] **Step 1: Create the app in place**

Run: `npx create-next-app@latest . --ts --app --src-dir --eslint --no-tailwind --import-alias "@/*" --use-npm --yes`
The folder already contains `docs/` and `.superpowers/`; keep them. Expected: `src/app/page.tsx` exists.

- [ ] **Step 2: Initialize git and ignore brainstorm files**

Run `git init`, append `.superpowers/` and `.env*` (except `.env.example`) to `.gitignore`.

- [ ] **Step 3: Add test tooling**

Run: `npm i -D vitest @vitejs/plugin-react jsdom @testing-library/react @testing-library/jest-dom @playwright/test @axe-core/playwright && npx playwright install chromium`
Add scripts `"test": "vitest run"`, `"e2e": "playwright test"`. Vitest: jsdom environment, `@` alias to `src`, include `tests/unit/**`. Playwright: projects `desktop` (1440×900) and `phone` (390×844), `baseURL` `http://localhost:3100`.

- [ ] **Step 4: Write smoke tests**

```ts
// tests/unit/smoke.test.ts
import { expect, test } from "vitest";
test("vitest runs", () => expect(1 + 1).toBe(2));
```
```ts
// tests/e2e/smoke.spec.ts
import { test, expect } from "@playwright/test";
test("home responds", async ({ page }) => {
  const res = await page.goto("/");
  expect(res?.status()).toBe(200);
});
```

- [ ] **Step 5: Run both**

Run: `npm test && npm run e2e`
Expected: both PASS.

- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "chore: scaffold Next.js app with Vitest and Playwright; add V3 spec and plan"
```

---

### Task 2: Content schema and loaders

**Files:**
- Create: `src/lib/content/schema.ts`, `src/lib/content/load.ts`, `tests/unit/content/load.test.ts`, `tests/unit/content/fixtures/` (a tiny valid set and invalid files)

**Interfaces:**
- Produces (all server-only; `load.ts` starts with `import "server-only"`):
  - `type Link = { label: string; href: string }`
  - `type Result = { value: string; label: string }`
  - `type Project = { slug: string; title: string; summary: string; date: string; order: number; featured: boolean; stack: string[]; links: Link[]; results: Result[]; diagram?: { figure: string; caption: string }; placeholder: boolean; bodyHtml: string; bodyText: string }`
  - `type Job = { slug: string; company: string; role: string; start: string; end: string; order: number; summary: string; placeholder: boolean; bodyHtml: string; bodyText: string }`
  - `type NoteName = "resume" | "about" | "classes" | "interests" | "facts"`
  - `type Note = { name: NoteName; title: string; placeholder: boolean; bodyHtml: string; bodyText: string }`
  - `type ContentDocument = { id: string; kind: "project" | "job" | "note"; title: string; href: string; text: string }` (for Plan 2 ingestion)
  - `getProjects(dir?: string): Project[]` (sorted by `order`), `getProject(slug: string, dir?: string): Project | undefined`, `getJobs(dir?: string): Job[]`, `getNote(name: NoteName, dir?: string): Note`, `getSuggestedQuestions(dir?: string): string[]`, `getAllDocuments(dir?: string): ContentDocument[]`
  - `dir` defaults to `<repo>/content`; tests pass a fixtures dir.
  - A project with `diagram` set must have `public/diagrams/<slug>.svg`.
  - `ContentError extends Error` thrown with the offending file path in `message`.
  - Hrefs: project `/projects/<slug>`, job `/experience#<slug>`, note `about`/`classes`/`interests`/`facts` → `/about`, `resume` → `/resume`.

- [ ] **Step 1: Write failing tests**

```ts
// tests/unit/content/load.test.ts
const OK = path.join(__dirname, "fixtures/ok");
test("projects load sorted by order with html and text bodies", () => {
  const ps = getProjects(OK);
  expect(ps.map(p => p.slug)).toEqual(["alpha", "beta"]);
  expect(ps[0].bodyHtml).toContain("<h2");
  expect(ps[0].bodyText).not.toContain("<");
});
test("missing required field names the file", () => {
  expect(() => getProjects(path.join(__dirname, "fixtures/missing-title")))
    .toThrow(/missing-title.*projects.*\.md/);
});
test("duplicate slug fails", () => {
  expect(() => getProjects(path.join(__dirname, "fixtures/dup-slug"))).toThrow(ContentError);
});
test("diagram declared without svg fails", () => {
  expect(() => getProjects(path.join(__dirname, "fixtures/no-svg"))).toThrow(/diagrams/);
});
test("getAllDocuments covers projects, jobs and notes with hrefs", () => {
  const docs = getAllDocuments(OK);
  expect(docs.find(d => d.id === "project:alpha")?.href).toBe("/projects/alpha");
  expect(docs.find(d => d.kind === "note" && d.title)?.href).toMatch(/^\/(about|resume)$/);
});
test("suggested questions are a non-empty string list", () => {
  expect(getSuggestedQuestions(OK).length).toBeGreaterThan(0);
});
```
Slug comes from the filename, so the duplicate-slug fixture uses a `slug:` frontmatter override on one file. Support an optional `slug` override for exactly this reason.

- [ ] **Step 2: Run to verify they fail**

Run: `npx vitest run tests/unit/content`
Expected: FAIL (module not found).

- [ ] **Step 3: Implement `schema.ts` and `load.ts`**

`npm i gray-matter zod marked server-only`. Parse with gray-matter, validate frontmatter with zod (`placeholder` defaults to `false`, `links`/`results`/`stack` default to `[]`), render with `marked`, and derive `bodyText` by stripping tags from the HTML. Diagram SVGs are checked under `<dir>/../public/diagrams` for the real content and `<dir>/public/diagrams` for fixtures, via one helper `diagramPath(dir, slug)`.

- [ ] **Step 4: Run tests**

Run: `npx vitest run tests/unit/content`
Expected: PASS.

- [ ] **Step 5: Commit** — `feat: content schema and loaders with build-time validation`

---

### Task 3: Starter content and templates

**Files:**
- Create: everything under `content/` from the file structure; `public/resume.pdf` (copy of `/Users/nishanthgandhe/Documents/Nishanth_Resume.pdf`); `tests/unit/content/real-content.test.ts`

**Interfaces:**
- Consumes: Task 2 loaders and schemas.
- Produces: the real content set every page and Plan 2 reads.

- [ ] **Step 1: Write failing test against the real content**

```ts
test("real content validates", () => {
  expect(getProjects().length).toBe(10);
  expect(getJobs().length).toBe(6);
  for (const n of ["resume","about","classes","interests","facts"] as const) expect(getNote(n).title).toBeTruthy();
});
test("featured projects are the six from the spec, in order", () => {
  expect(getProjects().filter(p => p.featured).map(p => p.slug)).toEqual(
    ["heimdall","capital-one-mdl","cryptopipeline","clinical-nlp","unisim-mcp","stellar-fingerprints"]);
});
test("diagrams exist for exactly the three launch projects", () => {
  expect(getProjects().filter(p => p.diagram).map(p => p.slug).sort()).toEqual(["capital-one-mdl","cryptopipeline","heimdall"]);
});
test("owner-only notes are marked placeholder until written", () => {
  for (const n of ["about","classes","interests","facts"] as const) expect(getNote(n).placeholder).toBe(true);
});
```

- [ ] **Step 2: Run to verify it fails**

Run: `npx vitest run tests/unit/content/real-content.test.ts`
Expected: FAIL.

- [ ] **Step 3: Write the content**

- Projects (slugs): `heimdall`, `capital-one-mdl`, `cryptopipeline`, `clinical-nlp`, `unisim-mcp`, `stellar-fingerprints` (featured, in that order); `f1-tyre-model`, `southwest-baggage`, `load-balancer`, `aggie-data-science` (not featured). Each body has `## The problem`, `## What I built`, `## Results`, written in first person, plain and specific. Results use only numbers from the résumé or READMEs (for example 89%, −14%, <200 ms, 22 coins, ~80% from 20 labels, 4×, ~30%, 30-person team). Read each repo's README with `curl -sL https://raw.githubusercontent.com/<owner>/<repo>/HEAD/README.md`. Capital One comes from the résumé only.
- Jobs: `capital-one`, `college-contact`, `tamu-cybersecurity`, `state-farm`, `capsher`, `beats-externship`, from the résumé.
- `resume.md`: education (B.S. CS + minor, Texas A&M, May 2027, GPA 3.94, honors), skills, certifications, and contact details the owner approved: email, phone, LinkedIn, GitHub, "Dallas, Texas".
- `about.md`, `classes.md`, `interests.md`, `facts.md`: `placeholder: true`, a short body explaining what to write, plus one true line where known ("I read a lot of webtoons, manga and manhwa." in `interests.md`).
- `suggested-questions.md`: frontmatter `questions:` with "How does Heimdall work?", "What did you build at Capital One?", "How does CryptoPipeline work?", "What do you do for fun?".
- `_templates/`: commented frontmatter examples for project, job and note.
- Diagram frontmatter for the three launch projects: `figure: "Fig. 1" | "Fig. 2" | "Fig. 3"` plus a caption (`what happens to one tool call`, `from wallet tap to verified identity`, `one day in the pipeline`).

- [ ] **Step 4: Run test**

Run: `npx vitest run tests/unit/content`
Expected: PASS once Task 4's SVGs exist. Add empty placeholder SVGs now (`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 300"></svg>`); Task 4 fills them.

- [ ] **Step 5: Commit** — `content: starter projects, jobs, résumé and placeholders`

---

### Task 4: Design tokens, fonts, blueprint diagrams

**Files:**
- Create: `src/styles/tokens.css`, `src/components/diagram/BlueprintSheet.tsx`, `BlueprintSheet.module.css`, `public/diagrams/{heimdall,capital-one-mdl,cryptopipeline}.svg`, `tests/unit/diagram/BlueprintSheet.test.tsx`
- Modify: `src/app/layout.tsx` (fonts as CSS variables `--font-ui`, `--font-hand`; import tokens; hidden `<svg>` defining `<filter id="pencil">`)

**Interfaces:**
- Produces:
  - `BlueprintSheet({ svg, title, figure, date, caption, animate = true }: { svg: string; title: string; figure: string; date: string; caption: string; animate?: boolean }): JSX.Element`, a client component. It renders the title block (Project / Figure / Date), injects `svg` markup, and sets `data-drawn="true"` on its root when at least 30% is visible (IntersectionObserver) or immediately when `animate` is false or reduced motion is set.
  - SVG authoring convention (document in `content/_templates/diagram.md`): root `viewBox` only; strokes are `<path|rect|circle class="ln" pathLength="1" style="--i:N">`; modifier classes `note` (amber `#F2B45A`) and `thick`; labels are `<text>`, with `class="note"` for amber and `class="sm"` for small. Draw order is `--i`. Lines wobble via `filter:url(#pencil)`.
  - Server helper in `load.ts`: `getDiagramSvg(slug: string): string | undefined` (reads `public/diagrams/<slug>.svg`).

- [ ] **Step 1: Write failing component test**

```tsx
test("renders title block and injected strokes", () => {
  render(<BlueprintSheet svg={'<svg viewBox="0 0 10 10"><path class="ln" pathLength="1" d="M0 0L5 5"/></svg>'}
    title="Heimdall" figure="Fig. 1" date="Fall 2026" caption="what happens to one tool call" />);
  expect(screen.getByText("Heimdall")).toBeInTheDocument();
  expect(screen.getByText("Fig. 1")).toBeInTheDocument();
  expect(document.querySelector("path.ln")).not.toBeNull();
});
test("animate=false is drawn immediately", () => {
  const { container } = render(<BlueprintSheet animate={false} svg="<svg/>" title="t" figure="f" date="d" caption="c" />);
  expect(container.firstElementChild).toHaveAttribute("data-drawn", "true");
});
```
The root carries `data-drawn="true"` once drawn (a CSS-module-safe hook, also used by e2e).

- [ ] **Step 2: Run** — `npx vitest run tests/unit/diagram` — expect FAIL.

- [ ] **Step 3: Implement tokens, layout fonts, BlueprintSheet, and the three SVGs**

Tokens: all palette hex from Global Constraints as `--c-*` variables, a type scale, and `--ease-out: cubic-bezier(.2,.8,.2,1)`. Sheet look: blueprint `#1E3A6B` background with a faint white grid (`rgba(255,255,255,.09)`, 22px cells), title block rules `rgba(255,255,255,.28)`, strokes `#EEF2FF` at 1.7px, notes `#F2B45A`, rotate −0.4°, and a soft indigo shadow. Draw-in: `stroke-dasharray: 1 1.2; stroke-dashoffset: 1.1; visibility: hidden` until on, then animate the offset to 0 over 0.9s, staggered `calc(var(--i)*120ms)`. Port the three diagrams' geometry from `proto-f3-chat.html` (Heimdall, CryptoPipeline) and `proto-a-notebook.html` (Capital One), converted to the convention.

- [ ] **Step 4: Run** — `npx vitest run tests/unit/diagram tests/unit/content` — expect PASS.

- [ ] **Step 5: Commit** — `feat: design tokens, fonts and blueprint diagram sheet`

---

### Task 5: App shell with sidebar and mobile nav

**Files:**
- Create: `src/components/shell/Sidebar.tsx`, `Sidebar.module.css`, `MobileNav.tsx`, `MobileNav.module.css`, `tests/e2e/shell.spec.ts`; minimal server pages for every tab route (heading only, filled in Tasks 6 and 9)
- Modify: `src/app/layout.tsx` (grid: 250px sidebar + main; `<main>` scrolls; slot for the chat dock)

**Interfaces:**
- Produces: `TABS: readonly { href: string; label: string }[]` exported from `Sidebar.tsx` in the Global Constraints order. Sidebar marks the active link with `aria-current="page"` (exact match for `/`, prefix match for others). Below 820px the sidebar hides and `MobileNav` shows a top bar with the name and a menu button (`aria-expanded`) that opens the same links.

- [ ] **Step 1: Write failing e2e**

```ts
test("sidebar lists tabs in order and marks the active one", async ({ page }, info) => {
  test.skip(info.project.name === "phone");
  await page.goto("/projects");
  const links = page.getByRole("navigation", { name: "Main" }).getByRole("link");
  await expect(links).toHaveText(["Ask me","Projects","Experience","About me","Résumé","Contact"]);
  await expect(page.getByRole("link", { name: "Projects" })).toHaveAttribute("aria-current", "page");
});
test("phone menu opens and navigates", async ({ page }, info) => {
  test.skip(info.project.name !== "phone");
  await page.goto("/");
  await page.getByRole("button", { name: "Menu" }).click();
  await page.getByRole("link", { name: "Experience" }).click();
  await expect(page).toHaveURL(/\/experience$/);
});
test("keyboard focus is visible on nav links", async ({ page }, info) => {
  test.skip(info.project.name === "phone");
  await page.goto("/");
  await page.keyboard.press("Tab");
  const outline = await page.evaluate(() => getComputedStyle(document.activeElement!).outlineStyle);
  expect(outline).not.toBe("none");
});
```

- [ ] **Step 2: Run** — `npx playwright test tests/e2e/shell.spec.ts` — expect FAIL.

- [ ] **Step 3: Implement**

Sidebar: night indigo background; the name (white, 800 weight) and the line "Builds backends, ML and AI guardrails"; links in sidebar text color, white when active; GitHub/LinkedIn/Email at the bottom with hrefs read from `resume.md` frontmatter (`links:`). The active indicator is a single absolutely positioned element that slides with `transform` (0.45s, `--ease-out`). Keep its styling deliberately plain (indigo raised background, no left inset glow): the owner flagged the F3 block and shadow for redesign in the polish pass.

- [ ] **Step 4: Run** — `npx playwright test tests/e2e/shell.spec.ts` — expect PASS.

- [ ] **Step 5: Commit** — `feat: app shell with sliding sidebar and phone menu`

---

### Task 6: Projects page (list, open in place, shareable URLs)

**Files:**
- Create: `src/components/projects/ProjectList.tsx`, `ProjectList.module.css`, `src/app/projects/[slug]/page.tsx`, `tests/e2e/projects.spec.ts`
- Modify: `src/app/projects/page.tsx`

**Interfaces:**
- Consumes: `getProjects`, `getProject`, `getDiagramSvg`, `BlueprintSheet`, `useChat().ask` (Task 8; until then the button is a link to `/?q=<question>`, and Task 8 swaps it).
- Produces: `ProjectList({ projects, openSlug }: { projects: ProjectView[]; openSlug?: string })` where `ProjectView = Pick<Project,"slug"|"title"|"summary"|"date"|"stack"|"links"|"results"|"bodyHtml"> & { diagram?: { svg: string; figure: string; caption: string } }`. Each row is a `<button aria-expanded>` that opens its detail in place (CSS `grid-template-rows` 0fr→1fr, 0.6s) and updates the URL to `/projects/<slug>` with `history.replaceState`. `/projects/[slug]` renders the same list with that item open (`generateStaticParams` from `getProjects`; unknown slug → `notFound()`). Server-rendered markup includes every project's body text, so it's readable without JS (closed details use the hidden pattern, visible when JS is off via `<noscript>` styles or `details/summary` fallback; implementer's choice).

- [ ] **Step 1: Write failing e2e**

```ts
test("lists featured projects first and opens one in place", async ({ page }) => {
  await page.goto("/projects");
  const rows = page.getByRole("button", { expanded: false });
  await expect(rows.first()).toContainText("Heimdall");
  await page.getByRole("button", { name: /CryptoPipeline/ }).click();
  await expect(page).toHaveURL(/\/projects\/cryptopipeline$/);
  await expect(page.getByText("one day in the pipeline")).toBeVisible();
});
test("deep link opens the project", async ({ page }) => {
  await page.goto("/projects/heimdall");
  await expect(page.getByRole("button", { name: /Heimdall/ })).toHaveAttribute("aria-expanded", "true");
});
test("unknown project 404s", async ({ page }) => {
  expect((await page.goto("/projects/nope"))?.status()).toBe(404);
});
```

- [ ] **Step 2: Run** — expect FAIL. **Step 3: Implement.** Big-type rows (title 28px/700, summary muted, date), hover nudges the title 8px and colors it system blue. The detail shows bodyHtml, results as value/label pairs, stack, links, the diagram (if any), and an "Ask me about it" action for projects listed in suggested questions or featured. **Step 4: Run** — expect PASS.

- [ ] **Step 5: Commit** — `feat: projects list with open-in-place details and deep links`

---

### Task 7: Chat protocol and stream parser

**Files:**
- Create: `src/lib/chat/protocol.ts`, `src/lib/chat/stream.ts`, `tests/unit/chat/stream.test.ts`

**Interfaces:**
- Produces (shared with Plan 2; do not rename):
```ts
export type Turn = { role: "user" | "assistant"; content: string };
export type ChatRequest = { messages: Turn[]; sessionToken?: string };
export type Source = { id: string; title: string; href: string; passage: string };
export type DiagramRef = { slug: string; title: string; figure: string; date: string; caption: string };
export type ChatEvent =
  | { type: "retrieval"; sources: Source[] }
  | { type: "token"; text: string }
  | { type: "diagram"; diagram: DiagramRef }
  | { type: "unknown"; text: string }            // not in notes; text is the reply
  | { type: "fallback"; sources: Source[]; note: string } // no LLM available
  | { type: "offline"; text: string }             // backend/database unavailable
  | { type: "error"; text: string }
  | { type: "done" };
export type AssistantState = "streaming" | "done" | "unknown" | "fallback" | "offline" | "error";
export type AssistantMessage = { id: string; role: "assistant"; text: string; sources: Source[]; diagram?: DiagramRef; state: AssistantState; note?: string };
```
- `parseEvents(stream: ReadableStream<Uint8Array>): AsyncGenerator<ChatEvent>` splits on `\n`, buffers partial lines, skips blank lines, and yields an `error` event for unparseable lines.
- `applyEvent(msg: AssistantMessage, ev: ChatEvent): AssistantMessage` is pure. `token` appends; `retrieval` sets sources; `diagram` sets diagram; `unknown`/`offline`/`error` set text and state; `fallback` sets sources, note and state; `done` sets state `done` unless already terminal.

- [ ] **Step 1: Write failing tests**

```ts
const enc = (parts: string[]) => new ReadableStream({ start(c) { parts.forEach(p => c.enqueue(new TextEncoder().encode(p))); c.close(); } });
test("events split across chunks are yielded once each", async () => {
  const out = []; for await (const e of parseEvents(enc(['{"type":"tok', 'en","text":"Hi"}\n{"type":"done"}\n']))) out.push(e);
  expect(out).toEqual([{ type: "token", text: "Hi" }, { type: "done" }]);
});
test("several events in one chunk", async () => {
  const out = []; for await (const e of parseEvents(enc(['{"type":"token","text":"a"}\n{"type":"token","text":"b"}\n']))) out.push(e);
  expect(out).toHaveLength(2);
});
test("garbage line becomes an error event", async () => {
  const out = []; for await (const e of parseEvents(enc(["nope\n"]))) out.push(e);
  expect(out[0].type).toBe("error");
});
test("applyEvent accumulates tokens and finishes", () => {
  let m: AssistantMessage = { id: "1", role: "assistant", text: "", sources: [], state: "streaming" };
  m = applyEvent(m, { type: "token", text: "At " }); m = applyEvent(m, { type: "token", text: "Capital One" });
  m = applyEvent(m, { type: "done" });
  expect(m).toMatchObject({ text: "At Capital One", state: "done" });
});
test("offline stays offline after done", () => {
  let m: AssistantMessage = { id: "1", role: "assistant", text: "", sources: [], state: "streaming" };
  m = applyEvent(applyEvent(m, { type: "offline", text: "x" }), { type: "done" });
  expect(m.state).toBe("offline");
});
```

- [ ] **Step 2: Run** — `npx vitest run tests/unit/chat` — expect FAIL. **Step 3: Implement.** **Step 4: Run** — expect PASS.

- [ ] **Step 5: Commit** — `feat: chat event protocol and NDJSON stream parser`

---

### Task 8: Chat UI, Ask me page and stub API

**Files:**
- Create: `src/components/chat/{ChatProvider,ChatDock,ChatThread,AssistantMessage,Greeting}.tsx` (+ CSS modules), `src/app/api/chat/route.ts`, `tests/e2e/chat.spec.ts`
- Modify: `src/app/layout.tsx` (wrap in `ChatProvider`; render `ChatDock` under main on every page), `src/app/page.tsx`, `src/components/projects/ProjectList.tsx` ("Ask me about it" calls `ask`)

**Interfaces:**
- Consumes: Task 7 types, `parseEvents`, `applyEvent`; `getSuggestedQuestions`.
- Produces: `useChat(): { messages: (UserMessage | AssistantMessage)[]; streaming: boolean; ask(question: string): void; reset(): void }` with `UserMessage = { id: string; role: "user"; text: string }`. `ask` navigates to `/` if elsewhere, appends the user turn, POSTs a `ChatRequest` (last 6 turns) to `/api/chat`, and folds events into the assistant message. Input over 500 characters is blocked client-side with a visible count. When `diagram` arrives, the message fetches `/diagrams/<slug>.svg` and renders `BlueprintSheet`.
- Stub `POST /api/chat` (Plan 2 replaces the body, keeping the contract): returns `application/x-ndjson` with `{"type":"offline","text":"The chat is resting for a moment. Everything's still in the tabs on the left."}` then `{"type":"done"}`. A `?q=` on `/` asks that question on load (used by no-JS fallbacks and links).

- [ ] **Step 1: Write failing e2e**

```ts
test("greeting and suggested questions render", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Hi, I'm Nishanth.");
  await expect(page.getByRole("button", { name: "How does Heimdall work?" })).toBeVisible();
});
test("asking shows the user turn and the calm offline reply", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "What did you build at Capital One?" }).click();
  await expect(page.getByText("What did you build at Capital One?").last()).toBeVisible();
  await expect(page.getByText(/chat is resting/)).toBeVisible();
});
test("asking from another tab switches to Ask me and keeps the thread across tabs", async ({ page }) => {
  await page.goto("/experience");
  await page.getByRole("textbox", { name: /ask/i }).fill("What classes have you taken?");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/$/);
  await page.getByRole("link", { name: "Projects" }).first().click();
  await page.getByRole("link", { name: "Ask me" }).first().click();
  await expect(page.getByText("What classes have you taken?")).toBeVisible();
});
test("streamed answer survives a tab switch mid-stream", async ({ page }) => {
  await page.route("/api/chat", async route => {
    const body = ['{"type":"token","text":"At Capital One "}', '{"type":"token","text":"I built it."}', '{"type":"done"}'].join("\n") + "\n";
    await new Promise(r => setTimeout(r, 400));
    await route.fulfill({ status: 200, contentType: "application/x-ndjson", body });
  });
  await page.goto("/");
  await page.getByRole("button", { name: "What did you build at Capital One?" }).click();
  await page.getByRole("link", { name: "Projects" }).first().click();
  await page.getByRole("link", { name: "Ask me" }).first().click();
  await expect(page.getByText("At Capital One I built it.")).toBeVisible();
});
test("diagram event renders a blueprint sheet", async ({ page }) => {
  await page.route("/api/chat", route => route.fulfill({ status: 200, contentType: "application/x-ndjson",
    body: '{"type":"token","text":"Here is the flow:"}\n{"type":"diagram","diagram":{"slug":"heimdall","title":"Heimdall","figure":"Fig. 1","date":"Fall 2026","caption":"what happens to one tool call"}}\n{"type":"done"}\n' }));
  await page.goto("/");
  await page.getByRole("button", { name: "How does Heimdall work?" }).click();
  await expect(page.getByText("what happens to one tool call")).toBeVisible();
});
```

- [ ] **Step 2: Run** — `npx playwright test tests/e2e/chat.spec.ts` — expect FAIL.

- [ ] **Step 3: Implement**

Match F3. New messages ease in (opacity and 8px rise, 0.45s), and the greeting is two lines at `clamp(52px, 7vw, 92px)`/900, line 2 in system blue; each line rises once on load. The suggested questions are a bordered list with a hover nudge. User bubbles are night indigo, and assistant text is 17px/1.65. Above each answer, a "Found N passages in …" line (a `<details>` listing the passages) appears when sources exist; `**bold**` in answer text gets the amber underline highlight (render the minimal inline markdown: bold, links, paragraphs). Source links go to `source.href`. The streaming caret is a 2px bar. Offline, fallback and unknown states use the same quiet text style as answers, never red error styling. The dock is a rounded composer with a 4px glow ring on focus, send disabled when empty, Enter sends and Shift+Enter adds a newline, and the textarea's accessible name is "Ask about my projects, my work, or anything else". The thread auto-scrolls only if the visitor is already near the bottom.

- [ ] **Step 4: Run** — `npx playwright test tests/e2e/chat.spec.ts` — expect PASS.

- [ ] **Step 5: Commit** — `feat: chat provider, Ask me page, docked composer and stub API`

---

### Task 9: Remaining pages and quality floor

**Files:**
- Create: `tests/e2e/pages.spec.ts`, `tests/e2e/quality.spec.ts`, `src/app/robots.ts`
- Modify: `src/app/experience/page.tsx`, `about/page.tsx`, `resume/page.tsx`, `contact/page.tsx`, `src/app/layout.tsx` (metadata: title "Nishanth Gandhe", description from `resume.md` summary, Open Graph)

**Interfaces:**
- Consumes: `getJobs`, `getNote`, Task 5 shell.
- Produces:
  - Experience: jobs newest first (by `order`), each an `<article id="<slug>">` with an expandable details section.
  - About: renders `about`, `interests`, `classes` and `facts` notes. Placeholder notes show a subtle "coming soon" line instead of their instructions text.
  - Résumé: `<object data="/resume.pdf">` with a download link.
  - Contact: email, LinkedIn and GitHub from `resume.md` frontmatter.
  - `robots.ts` disallows `/api/`.

- [ ] **Step 1: Write failing e2e**

```ts
test("experience lists Capital One first", async ({ page }) => {
  await page.goto("/experience");
  await expect(page.locator("main article[id]").first()).toHaveAttribute("id", "capital-one");
});
test("résumé offers a download", async ({ page }) => {
  await page.goto("/resume");
  await expect(page.getByRole("link", { name: /download/i })).toHaveAttribute("href", "/resume.pdf");
});
test("placeholder notes don't leak instructions", async ({ page }) => {
  await page.goto("/about");
  await expect(page.getByText(/write|template|placeholder/i)).toHaveCount(0);
});
test("robots disallows the API", async ({ request }) => {
  expect(await (await request.get("/robots.txt")).text()).toMatch(/Disallow: \/api\//);
});
```
```ts
// quality.spec.ts — runs on both projects
for (const path of ["/", "/projects", "/projects/heimdall", "/experience", "/about", "/resume", "/contact"]) {
  test(`no a11y violations and no horizontal scroll: ${path}`, async ({ page }) => {
    await page.goto(path);
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });
}
test("long words wrap on phone", async ({ page }, info) => {
  test.skip(info.project.name !== "phone");
  await page.route("/api/chat", r => r.fulfill({ status: 200, contentType: "application/x-ndjson",
    body: `{"type":"token","text":"${"Supercalifragilistic".repeat(8)} and a very long answer ${"word ".repeat(300)}"}\n{"type":"done"}\n` }));
  await page.goto("/");
  await page.getByRole("button", { name: "What do you do for fun?" }).click();
  await expect(page.getByText(/very long answer/)).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });
  test("project and experience text is readable", async ({ page }) => {
    await page.goto("/projects");
    await expect(page.getByText(/hash-chained/i).first()).toBeVisible();
    await page.goto("/experience");
    await expect(page.getByText(/Spring Boot/).first()).toBeVisible();
  });
});
test.describe("reduced motion", () => {
  test.use({ reducedMotion: "reduce" });
  test("diagram is fully drawn immediately", async ({ page }) => {
    await page.goto("/projects/heimdall");
    await expect(page.locator("[data-drawn='true']").first()).toBeVisible();
  });
});
```

- [ ] **Step 2: Run** — `npx playwright test tests/e2e/pages.spec.ts tests/e2e/quality.spec.ts` — expect FAIL.

- [ ] **Step 3: Implement** the pages, metadata and robots. Fix any axe or overflow findings (`overflow-wrap: anywhere` on message text).

- [ ] **Step 4: Run the whole suite**

Run: `npm test && npm run build && npm run e2e`
Expected: all PASS, build succeeds.

- [ ] **Step 5: Commit** — `feat: experience, about, résumé and contact pages; a11y, no-JS and reduced-motion checks`
