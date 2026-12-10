# Portfolio V3 Plan 4: Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship the warm editorial journal redesign: new theme, slimmer sidebar, chart-plus-timeline Experience, scrapbook About, diagram-card Projects with a slide-in project panel, all checked at 390, 1440 and 2560 px.

**Architecture:**
- **Theme:** colors live only in `tokens.css`. A unit test forbids hex literals anywhere else.
- **Pure helpers, unit tested:** the Experience chart geometry and the content list parsing are plain TypeScript in `src/lib`.
- **Client components** own the interaction: role selection, the bottom sheet, and the project panel.
- **Server pages** render everything, so every page works without JavaScript.
- **Project panel routing:** it stays on the existing `/projects` and `/projects/[slug]` routes. The client opens and closes it with `window.history.pushState` and reads the open slug from `usePathname()`. There are no intercepting routes.

**Tech Stack:** Next.js 16.5 (App Router, cacheComponents), React, CSS Modules, zod content schema, Vitest, Playwright and axe.

**Spec:** `docs/superpowers/specs/2026-12-09-portfolio-v3-redesign-design.md`. Mockups are in `.superpowers/brainstorm/37181-1796868863/content/` (`shell-home.html`, `exp-d-combined.html`, `about-b-scrapbook.html`, `proj-a2-panel.html`); their CSS is a good source for values.

## Global Constraints

- **Reading area colors:** paper `#f5f1e8`, card `#fbf9f4`, ink `#16182c`, muted `#6b6658`, hairline `#e2dbcb`.
- **Accents:** text blue `#2f5cf0`, text amber `#b5761c`. The navy sidebar and blueprint colors are unchanged.
- **Fonts:** JetBrains Mono (`next/font/google`, `--font-mono`) for small labels only. Schibsted Grotesk and Architects Daughter are unchanged.
- **Contrast:** every text pair passes WCAG AA. axe must report no violations.
- **No bold stat callouts.** Results are plain list lines.
- **Nothing preselected on load.**
- **No cards that grow taller.** Detail goes in a panel or sheet.
- **No recruiter-facing copy or filters.** Always "Resume", never "Résumé".
- **Reduced motion:** with `prefers-reduced-motion`, drawings show complete and slides become instant.
- **Without JavaScript:** every page shows all its content.
- **Large monitors (≥1900 px):** the root font grows slightly. Content keeps a max width of about 1240–1320 px, centered.
- **Phones:** ≤820 px is the phone layout.
- **Cost:** $0. No paid fonts or services.
- **Before routing work:** read the Next 16 docs in `node_modules/next/dist/docs/` before touching routing, redirects or `usePathname` behavior.

## Review Focus

1. **Navigating away while the project panel or Experience sheet is open:** the page must scroll again on the new tab, because the scroll lock is released. Tested in Task 8.
2. **"Ask me about …" from inside the project panel:** it closes the panel, unlocks scrolling, and the question appears on Ask me with the chat box visible. Tested in Task 8.
3. **Long titles, stacks and summaries** in project cards, the panel and the Experience sheet must wrap on a 390 px phone with no sideways scroll. Tested in Task 9.
4. **Esc closing the panel** returns keyboard focus to the card that opened it, and Tab never leaves the open panel. Tested in Task 8.
5. **Job dates of "Present"** or the current month must still draw a visible bar, never zero or negative width. Tested in Task 5.

---

### Task 1: Theme tokens, mono font, and one palette everywhere

**Files:**
- Modify: `src/styles/tokens.css`, `src/app/layout.tsx`, `src/app/globals.css`, `src/components/chat/chat.module.css`, `src/components/shell/Sidebar.module.css`, `src/components/shell/MobileNav.module.css`, and every other `*.module.css` with hex literals (`src/app/page.module.css`, `src/components/diagram/BlueprintSheet.module.css`, `src/components/projects/*.module.css`, `src/app/about/about.module.css`)
- Test: `tests/unit/theme.test.ts` (new), `tests/e2e/shell.spec.ts`, `tests/e2e/intro.spec.ts`

**Interfaces:**
- Produces these tokens, which later tasks use by name:
  - `--c-page` = `#f5f1e8`, `--c-card` = `#fbf9f4`, `--c-ink` = `#16182c`, `--c-muted` = `#6b6658`, `--c-line` = `#e2dbcb`
  - `--c-blue-text` = `#2f5cf0`, `--c-amber-text` = `#b5761c`
  - `--c-on-dark` = `#ffffff`, `--c-side-accent` (the current `#9db4ff`), `--c-scrim` (an rgba of night)
  - `--font-mono` (from layout.tsx)
  - Existing names are kept; values change.

- [ ] **Step 1: Write the failing tests**
  - `tests/unit/theme.test.ts`, test `colors live only in tokens.css`: read every `src/**/*.css` except `src/styles/tokens.css` and expect none to match `/#[0-9a-fA-F]{3,8}\b/`, `/rgba?\(\s*244,\s*246,\s*251/` or `/rgba?\(\s*\d+,\s*\d+,\s*\d+\s*\)/` (opaque rgb). rgba with alpha over `var()` colors is fine.
  - `tests/e2e/shell.spec.ts`, test `the page is warm paper and labels use the mono font`: on `/`, expect `getComputedStyle(document.body).backgroundColor` to be `rgb(245, 241, 232)`, and expect the chat box hint's computed `font-family` to contain `JetBrains Mono`.
  - `tests/e2e/intro.spec.ts`, test `the intro plays on warm paper`: during the intro, expect the `main` area's background to be `rgb(245, 241, 232)` and the chat box background `rgb(251, 249, 244)`.

- [ ] **Step 2: Run them and watch them fail**
  - Run: `npx vitest run tests/unit/theme.test.ts && npx playwright test tests/e2e/shell.spec.ts tests/e2e/intro.spec.ts -g "warm paper" --project=desktop`
  - Expected: FAIL. The theme test lists the files with hex literals, and the colors are still the old cool ones.

- [ ] **Step 3: Implement**
  - Add `JetBrains_Mono` in `layout.tsx` as `--font-mono`, on `<html>` next to the other fonts.
  - Set the token values from Global Constraints, and add the new tokens.
  - Replace every hex and opaque rgb literal outside `tokens.css` with a token. Shadows become `rgba(var(...))`-free alpha values over named tokens: use `color-mix(in srgb, var(--c-night) 35%, transparent)`.
  - Mono goes on the chat hint (`.note` in `chat.module.css`), the dates in `page.module.css`, and the BlueprintSheet title-block labels.
  - Large monitors: in `globals.css`, `@media (min-width: 1900px) { html { font-size: 106.25%; } }`.

- [ ] **Step 4: Run the tests and watch them pass**
  - Run the Step 2 command, then `npx playwright test tests/e2e/quality.spec.ts --project=desktop -g "a11y"`.
  - Expected: PASS, with axe reporting no contrast violations.

- [ ] **Step 5: Commit**: `feat: warm journal theme, mono labels, colors only in tokens`

### Task 2: Sidebar icons, Resume as a download, Contact removed, redirects

**Files:**
- Modify: `src/components/shell/tabs.ts`, `src/components/shell/Sidebar.tsx`, `src/components/shell/MobileNav.tsx` and their CSS, `next.config.ts`
- Create: `src/components/shell/icons.tsx`
- Delete: `src/app/resume/` and `src/app/contact/` (pages and CSS)
- Test: `tests/e2e/shell.spec.ts`, `tests/e2e/pages.spec.ts`, `tests/e2e/quality.spec.ts`

**Interfaces:**
- `TABS` becomes `[{ href: "/", label: "Ask me" }, { href: "/projects", label: "Projects" }, { href: "/experience", label: "Experience" }, { href: "/about", label: "About me" }]`.
- New `export const RESUME = { href: "/resume.pdf", label: "Resume" } as const` in `tabs.ts`.
- `icons.tsx` exports `GitHubIcon`, `LinkedInIcon`, `MailIcon` and `DownloadIcon`: `(props: { className?: string }) => JSX.Element`, each an inline 18 px stroke SVG with `aria-hidden`.
- `export function contactIcon(href: string): "github" | "linkedin" | "email" | null`, in `icons.tsx`.

- [ ] **Step 1: Write the failing tests** (rewrite the old ones in place)
  - `sidebar lists tabs in order and marks the active one`: expect Main nav links `["Ask me","Projects","Experience","About me","Resume"]`. Contact is absent.
  - `Resume downloads the PDF and is never the active tab`: the Resume link has `href="/resume.pdf"` and a `download` attribute, and never has `aria-current`.
  - `sidebar shows GitHub, LinkedIn and Email as named icons`: three links with accessible names "GitHub", "LinkedIn" and "Email". The email href starts with `mailto:`. Each contains an `svg`, and none has visible text.
  - `old Resume and Contact addresses redirect`: `request.get("/resume", { maxRedirects: 0 })` gives status 308 with location ending `/resume.pdf`, and `/contact` gives 308 to `/`.
  - In `shell.spec.ts`, `phone menu opens and navigates`: the menu also shows Resume and the three icons.
  - Delete the Resume and Contact tests in `pages.spec.ts` (`Resume offers a download…`, `Resume experience and projects…`, `contact lists email…`). In `quality.spec.ts`, remove `/resume` and `/contact` from the page loop.

- [ ] **Step 2: Run and watch them fail**
  - Run: `npx playwright test tests/e2e/shell.spec.ts -g "tabs|Resume|icons|redirect|phone menu"`
  - Expected: FAIL.

- [ ] **Step 3: Implement**
  - Sidebar: the tabs, a hairline, then a Resume `<a href download>` with `DownloadIcon`. The footer maps `links` through `contactIcon` and renders the icon with `aria-label` set to the link label. Links without an icon are skipped.
  - MobileNav mirrors the same layout.
  - Add `redirects()` in `next.config.ts`: `/resume` → `/resume.pdf` and `/contact` → `/`, both `permanent: true`.
  - Delete the two route folders and any imports of them.

- [ ] **Step 4: Run them and watch them pass**
  - Run the Step 2 command, plus `npx playwright test tests/e2e/pages.spec.ts tests/e2e/quality.spec.ts`.
  - Expected: PASS.

- [ ] **Step 5: Commit**: `feat: icon links, Resume downloads, Contact tab removed with redirects`

### Task 3: Chat source links for the removed pages

**Files:**
- Modify: `src/lib/rag/passages.ts`, `src/components/chat/AssistantMessage.tsx`
- Create: `src/components/chat/links.ts`
- Test: `tests/unit/rag/passages.test.ts`, `tests/unit/chat/links.test.ts` (new)

**Interfaces:**
- `export function isAppRoute(href: string): boolean` in `links.ts`. It returns true for paths starting `/` that aren't files (`/resume.pdf` is false), and false for `mailto:` and `http(s):`.
- In the contact passages, each section becomes its own `toPassages` call with `title` set to the channel ("Email", "Phone", "LinkedIn", "GitHub", "Location"), `heading` "Contact" and `sourceId` `note:contact`. The hrefs are:
  - Email: `mailto:<email>`
  - LinkedIn and GitHub: their URL
  - Phone and Location: `/about`
- The resume passages' href becomes `/resume.pdf`.

- [ ] **Step 1: Write the failing tests**
  - In `passages.test.ts`, update the old expectations:
    - `p.href === "/resume"` becomes `"/resume.pdf"`.
    - The contact test becomes `each way to reach me links to itself`: the Email passage href starts `mailto:`, the LinkedIn one matches `/linkedin\.com/`, the GitHub one matches `/github\.com/`, Phone and Location are `/about`, every title is one of the five channels, and every text is under 200 characters.
  - In `links.test.ts`:
    - `isAppRoute("/projects/heimdall")` is true
    - `isAppRoute("/experience#capital-one")` is true
    - `isAppRoute("/resume.pdf")` is false
    - `isAppRoute("mailto:a@b.c")` is false
    - `isAppRoute("https://linkedin.com/in/x")` is false

- [ ] **Step 2: Run and watch them fail**
  - Run: `npx vitest run tests/unit/rag/passages.test.ts tests/unit/chat/links.test.ts`
  - Expected: FAIL.

- [ ] **Step 3: Implement**
  - Change the passages as described.
  - In `AssistantMessage`, render `<Link>` only when `isAppRoute(s.href)`. Otherwise render a plain `<a>`, with `target="_blank" rel="noreferrer"` for http and pdf links.

- [ ] **Step 4: Run them and watch them pass**
  - Run the Step 2 command, plus `npx vitest run`.
  - Expected: PASS.
  - Then run `npm run sync` (it updates the changed passages), then `npm run eval:chat`.
  - Expected: the eval still passes. Its contact cases (email, LinkedIn) still find the right passage.

- [ ] **Step 5: Commit**: `feat: chat sources link to the PDF and straight to each contact channel`

### Task 4: About content — intro, quick facts, list helpers

**Files:**
- Modify: `src/lib/content/schema.ts`, `src/lib/content/load.ts`, `content/about.md`
- Test: `tests/unit/content/load.test.ts`, `tests/unit/content/real-content.test.ts`

**Interfaces:**
- `noteFrontmatter` gains `facts: z.array(z.object({ label: z.string().min(1), value: z.string().min(1) })).default([])`. `intro` already exists.
- In `load.ts`:
  - `export function listItems(markdown: string): string[]`: the top-level `- ` bullets, in order.
  - `export function sectionList(markdown: string, heading: string): string[]`: the bullets under `## <heading>` (or `###`), up to the next heading.
  - `export function groupedLists(markdown: string): { group: string; items: string[] }[]`: each `###` heading with its bullets.

- [ ] **Step 1: Write the failing tests**
  - `load.test.ts`:
    - `listItems` on `"- a\n- b\n\ntext"` gives `["a","b"]`.
    - `sectionList` on `"## Honors\n- x\n- y\n## Other\n- z"` with `"Honors"` gives `["x","y"]`.
    - `groupedLists` on `"intro\n### AI\n- ML\n### Security\n- SS\n- CR"` gives `[{group:"AI",items:["ML"]},{group:"Security",items:["SS","CR"]}]`.
  - `real-content.test.ts`, test `About has a short intro and four quick facts`:
    - `getNote("about").intro` is under 420 characters and starts with "Howdy!".
    - `facts` labels equal `["Based in","Graduating","Speaks","Program"]`.
    - `sectionList(getNote("facts").bodyMarkdown, "Honors")` has 5 items, including one matching `/Dean's Honor Roll/`.
    - `listItems(getNote("interests").bodyMarkdown)` has 5 items.
    - `groupedLists(getNote("classes").bodyMarkdown)` has 4 groups.

- [ ] **Step 2: Run and watch them fail**
  - Run: `npx vitest run tests/unit/content`
  - Expected: FAIL (the helpers aren't defined).

- [ ] **Step 3: Implement**
  - Add the three helpers and the schema field.
  - In `content/about.md` front matter, add:
    - `intro`: the exact spec §7 sentence pair
    - `facts`: Based in "Dallas area, Texas", Graduating "May 2027", Speaks "English, Telugu, some Spanish", Program "Engineering Honors"
  - The body (the full bio) stays unchanged.

- [ ] **Step 4: Run them and watch them pass**
  - Run: `npx vitest run`
  - Expected: PASS.

- [ ] **Step 5: Commit**: `content: About intro, quick facts, and list helpers`

### Task 5: Experience chart geometry

**Files:**
- Create: `src/lib/experience/chart.ts`
- Test: `tests/unit/experience/chart.test.ts`

**Interfaces:**
- `export function monthIndex(label: string, now: Date): number | null`. "Mon YYYY" gives `year*12 + month`, "Present" gives now's month, and anything else gives null.
- `export type ChartBar = { slug: string; company: string; section: "work" | "leadership"; left: number; width: number; row: number; labelBefore: boolean }`. `left` and `width` are percentages of the axis.
- `export function careerChart(jobs: { slug: string; company: string; section: "work" | "leadership"; start: string; end: string }[], now: Date): { years: { year: number; left: number }[]; bars: ChartBar[] }`
  - The axis runs from January of the earliest start year to December of now's year.
  - A bar covers start month through end month inclusive, so width is never under one month.
  - Rows: work first, then leadership. Each group is sorted by start, newest first.
  - `labelBefore` is `left + width > 72 && left > 30`.
  - Jobs with unparseable dates are dropped.

- [ ] **Step 1: Write the failing tests** (with `now = new Date(2026, 11, 9)`):
  - `monthIndex("Jun 2026", now) === 2026*12+5`
  - `monthIndex("Present", now) === 2026*12+11`
  - `monthIndex("someday", now) === null`
  - Axis years are 2022..2026 when the earliest start is Apr 2022. The first year's left is 0.
  - Capital One (Jun 2026–Aug 2026) and Texas A&M Cybersecurity (Dec 2023–Present) both have `width > 0`, and Cybersecurity's `left + width` is about 100 (±0.1).
  - A job starting and ending "Dec 2026" gets a width of exactly one month: `100 / 60` (±0.01) on a 60-month axis.
  - Rows: every work bar comes before every leadership bar, and work rows are in descending start order.
  - `labelBefore` is true for Cybersecurity and false for Capital One.

- [ ] **Step 2: Run and watch them fail**
  - Run: `npx vitest run tests/unit/experience`
  - Expected: FAIL (module missing).

- [ ] **Step 3: Implement** `chart.ts`.

- [ ] **Step 4: Run them and watch them pass**
  - Run the Step 2 command.
  - Expected: PASS.

- [ ] **Step 5: Commit**: `feat: career chart geometry for Experience`

### Task 6: Experience page — chart, timeline, panel, phone sheet

**Files:**
- Create: `src/components/experience/ExperienceExplorer.tsx` and `ExperienceExplorer.module.css`
- Modify: `src/app/experience/page.tsx`
- Delete: `src/components/experience/OpenFromHash.tsx` (the explorer handles the hash), plus the old job styles in `src/app/page.module.css`
- Test: `tests/e2e/pages.spec.ts`

**Interfaces:**
- Consumes `careerChart` (Task 5), with `now` computed in the server page at build time. Ruling: "Present" ends at the build month, which keeps hydration stable. Deploys are frequent.
- Consumes `getJobs()`.
- `ExperienceExplorer` props: `{ jobs: JobView[]; chart: ReturnType<typeof careerChart> }`, where `type JobView = Pick<Job, "slug" | "company" | "role" | "start" | "end" | "section" | "summary" | "bodyHtml"> & { diagram?: { svg: string; title: string; label: string; figure: string; date: string; caption: string } }`.

- [ ] **Step 1: Write the failing tests** (replace the old `details`-based Experience tests in `pages.spec.ts`):
  - `nothing is selected on load`: no row or bar has `aria-pressed="true"`, and on desktop the panel text "Pick a role on the chart or the list" is visible.
  - `the chart shows every role as a bar`: 13 buttons inside the chart region (`role=group` named "Career chart"). Capital One's bar is blue and Aggie Data Science Club's is amber (compare computed backgrounds).
  - `clicking a row opens the role in the panel`: click the "State Farm" row. The panel heading "State Farm" is visible, along with the bullet text `/400% faster/`, and the State Farm bar has `aria-pressed="true"`.
  - `clicking a bar opens the same role`: click the "Capital One" bar, and the panel heading "Capital One" is visible.
  - `Ask about a role asks on Ask me`: the panel's "Ask me about State Farm" link has href `/?q=What%20did%20you%20do%20at%20State%20Farm%3F`. Clicking it shows that question in the thread.
  - `experience anchors from chat sources select the job`: `/experience#capsher-technology` loads with the Capsher panel heading visible.
  - The phone-only test `a role opens in a bottom sheet that closes`: tap "State Farm". A dialog named "State Farm" is visible and its top is past mid-screen. Close hides it. Tap again and Esc hides it. Tap again and `page.goBack()` hides it.
  - Rewrite `leadership and research roles sit under their own heading` against the new list.
  - Keep the existing no-locations test.

- [ ] **Step 2: Run and watch them fail**
  - Run: `npx playwright test tests/e2e/pages.spec.ts -g "selected|chart|row|bar|Ask about|anchors|bottom sheet|leadership"`
  - Expected: FAIL.

- [ ] **Step 3: Implement** `ExperienceExplorer` as the spec §3 describes. The rest is the builder's call. A few points are fixed:
  - Rows and bars are `<button aria-pressed>`.
  - The detail renders `bodyHtml` and the optional `BlueprintSheet`.
  - The Ask link follows the `ProjectList` pattern: href `/?q=…` and `ask()` on click.
  - Selecting a role updates the hash: `replaceState` on desktop, and `pushState` at 820 px or narrower, so Back closes the sheet. `hashchange` and `popstate` re-select.
  - The phone sheet is `role="dialog" aria-modal` with focus on Close. It locks body scroll and unlocks on close and on unmount.
  - Without JS, the server markup lists every job's details below the list. Hide them visually with a `.js`-scoped class.

- [ ] **Step 4: Run them and watch them pass**
  - Run the Step 2 command for both projects, then `npx playwright test tests/e2e/chat.spec.ts -g "source"`.
  - Expected: PASS.

- [ ] **Step 5: Commit**: `feat: Experience career chart, timeline and detail panel`

### Task 7: About page — scrapbook with self-drawing sketches

**Files:**
- Modify: `src/app/about/page.tsx` and `about.module.css`
- Create: `src/components/about/sketches.tsx`, `src/components/about/InterestPrints.tsx` and `InterestPrints.module.css`
- Test: `tests/unit/about/sketches.test.ts` (new), `tests/e2e/pages.spec.ts`

**Interfaces:**
- `export type SketchKey = "manga" | "cooking" | "pickleball" | "projects" | "music" | "generic"`
- `export function sketchFor(interest: string): SketchKey`. It matches case-insensitively: `/manga|manhwa|comic/` gives manga, `/cook/` cooking, `/pickleball|tennis|sport/` pickleball, `/project|build|code/` projects, `/music|song/` music, and anything else generic.
- `export function Sketch({ name }: { name: SketchKey }): JSX.Element`: a `viewBox="0 0 120 110"` SVG whose strokes have `pathLength="1"` and `style={{ "--i": n }}`. Copy the doodle paths for the five sketches from `gen.py`'s `DOODLE` in the mockup folder. The generic sketch is a small star with a pencil underline.
- `InterestPrints` props: `{ interests: string[] }` (client). It adds `data-drawn` when the row scrolls into view, or right away with reduced motion or no IntersectionObserver, mirroring `BlueprintSheet`.

- [ ] **Step 1: Write the failing tests**
  - Unit:
    - `sketchFor("Reading manga and manhwa") === "manga"`
    - `sketchFor("Cooking") === "cooking"`
    - `sketchFor("Playing pickleball") === "pickleball"`
    - `sketchFor("Building random projects") === "projects"`
    - `sketchFor("Listening to music") === "music"`
    - `sketchFor("Gardening") === "generic"`
  - e2e, rewriting `About me shows the owner's bio` and `About me has the portrait…`:
    - The intro text starting "Howdy! I'm a senior" is visible, and the full-bio phrase "Ultimately, I plan on pursuing an MBA" is not on the page.
    - The facts show "Dallas area, Texas" and "May 2027".
    - The portrait `img` is visible inside a `figure`.
    - The "When I'm not coding" section has 5 `figure`s, each with an `svg` and a caption.
    - "Machine Learning" and "Cybersecurity Risk" are visible, and so is an Honors list containing "Dean's Honor Roll five times at Texas A&M".
    - No "random facts".
  - e2e `sketches draw in when scrolled to`: after scrolling to the section and waiting 2.5 s, the prints container has `data-drawn="true"`.

- [ ] **Step 2: Run and watch them fail**
  - Run: `npx vitest run tests/unit/about && npx playwright test tests/e2e/pages.spec.ts -g "About|sketches"`
  - Expected: FAIL.

- [ ] **Step 3: Implement** the page as spec §4 describes, from `getNote("about")` (`intro`, `facts`), `listItems(interests)`, `groupedLists(classes)` and `sectionList(facts, "Honors")`.
  - Prints are tilted (`rotate` -3, 2.5, -1.5, 3, -2 deg, cycling) and straighten on hover.
  - The captions use the hand font.
  - The portrait print says "gig 'em" in hand.
  - On phones: one column, and prints in two columns.

- [ ] **Step 4: Run them and watch them pass**
  - Run the Step 2 command for both projects.
  - Expected: PASS.

- [ ] **Step 5: Commit**: `feat: scrapbook About page with self-drawing interest sketches`

### Task 8: Projects — diagram cards and the slide-in project panel

**Files:**
- Create: `src/components/projects/ProjectGrid.tsx` and `ProjectGrid.module.css`, `src/components/projects/ProjectPanel.tsx` and `ProjectPanel.module.css`
- Modify: `src/app/projects/page.tsx`, `src/app/projects/[slug]/page.tsx`, `src/components/projects/MoreProjects.tsx` and its CSS (restyle only, behavior kept)
- Delete: `src/components/projects/ProjectList.tsx` and its CSS
- Test: `tests/e2e/projects.spec.ts`, `tests/e2e/chat.spec.ts` (the `Ask me about it` test)

**Interfaces:**
- Consumes `getProjectViews()` and `ProjectView` (unchanged).
- `export function projectSlugFromPath(pathname: string): string | undefined` in `ProjectGrid.tsx`. `/projects/heimdall` gives `"heimdall"`, and `/projects` or anything else gives undefined. It's exported for the unit test.
- `ProjectGrid` props: `{ projects: ProjectView[]; openSlug?: string }`.
  - The open slug is `openSlug` until hydrated, then `projectSlugFromPath(usePathname())`.
  - Cards are `<a href="/projects/<slug>">`. A click calls `preventDefault` and does `history.pushState(null, "", href)`.
  - Closing does `pushState` to `/projects`.
- `ProjectPanel` props: `{ project: ProjectView; next: ProjectView; onClose(): void; onNext(slug: string): void }`.
  - Its close control is a `Link href="/projects"`, so it works without JS.
  - It's a `role="dialog" aria-modal="true"`, labelled by the title.
  - `next` wraps around.

- [ ] **Step 1: Write the failing tests** (replace the open-in-place tests in `projects.spec.ts`)
  - Unit (`tests/unit/projects/slug.test.ts`):
    - `projectSlugFromPath("/projects/heimdall") === "heimdall"`
    - `projectSlugFromPath("/projects") === undefined`
    - `projectSlugFromPath("/experience") === undefined`
  - `featured projects are diagram cards in order`: the first three card headings are "Heimdall", "This site's chat" and "CryptoPipeline". Each card contains an `svg`.
  - `card diagrams draw in when scrolled to`: the first card reaches `data-drawn="true"` within 3 s.
  - `clicking a card opens the panel and updates the URL`:
    - Click the CryptoPipeline card.
    - The URL becomes `/projects/cryptopipeline`, and the dialog "CryptoPipeline" is visible.
    - It contains the results line `/99.9% uptime/`, the heading "The problem", and links "Live site" and "GitHub".
  - `Back, Esc and the close button close the panel`: open, then `goBack()` closes it and the URL is `/projects`. Open, Esc closes it. Open, the close button closes it.
  - `Esc returns focus to the card` (Review Focus 4): after Esc, `document.activeElement` is the CryptoPipeline card link. With the panel open, pressing Tab 25 times keeps focus inside the dialog.
  - `Next moves to the following project`: from Heimdall, "Next: This site's chat" opens that project and the URL updates.
  - `deep link opens the panel`: `/projects/heimdall` shows the dialog "Heimdall" on load.
  - Keep `unknown project shows the not-found page and is not indexed`, `More projects anchor` and `More projects have no detail page`.
  - `leaving with the panel open releases the scroll lock` (Review Focus 1): open a panel, click the sidebar Experience tab (open the menu on phones), and expect `getComputedStyle(document.body).overflow !== "hidden"`, with `window.scrollBy` actually scrolling.
  - In `chat.spec.ts`, `Ask me about it from the panel asks on the Ask me tab` (Review Focus 2): open Heimdall, click "Ask me about Heimdall". The URL becomes `/`, the question shows in the thread, the chat box is visible, and body overflow is not hidden.

- [ ] **Step 2: Run and watch them fail**
  - Run: `npx vitest run tests/unit/projects && npx playwright test tests/e2e/projects.spec.ts tests/e2e/chat.spec.ts -g "card|panel|Back|focus|Next|deep link|scroll lock|from the panel"`
  - Expected: FAIL.

- [ ] **Step 3: Implement** spec §5:
  - Cards show a mono "Fig. N · caption" label over the diagram, the title, date, summary and the full stack. They draw in on scroll, reusing the BlueprintSheet observer approach.
  - The panel contents follow the spec's order: Results is a plain `<ul>`, the write-up is `bodyHtml`, and the bottom has Ask and Next.
  - The panel has a scrim, slides in with `transform`, and locks body scroll. It unlocks on close, on unmount and on `pathname` leaving `/projects`.
  - Focus trap. Focus moves to Close on open and back to the opening card on close.
  - The panel and scrim sit above the chat dock.
  - The `[slug]` page renders `ProjectGrid` with `openSlug` (keep its Suspense and `notFound` handling).
  - Placeholder projects show "More details soon." in the panel.

- [ ] **Step 4: Run them and watch them pass**
  - Run the Step 2 command for both projects.
  - Expected: PASS.

- [ ] **Step 5: Commit**: `feat: Projects diagram cards with a slide-in project panel`

### Task 9: Every size, no-JS and quality sweep

**Files:**
- Modify: `tests/e2e/quality.spec.ts`, plus any CSS the new tests expose
- Test: `tests/e2e/quality.spec.ts`

**Interfaces:**
- Consumes every page above.

- [ ] **Step 1: Write the failing tests**
  - `every page fits at 390, 1440 and 2560 px`: in the desktop project, for each of `/`, `/projects`, `/projects/heimdall`, `/experience` and `/about`, at widths 1440 and 2560 (`page.setViewportSize`), expect no horizontal scroll. The phone project covers 390.
  - At 2560 px, the `/projects` grid's width is at most 1320 px plus padding, and the root font size is 17 px.
  - `long text wraps in cards, the panel and the sheet on phone` (Review Focus 3, phone only):
    - Inject a 90-character unbroken word into the first card's title and summary, and into the open panel's title and stack.
    - Do the same with the Experience sheet's heading.
    - Expect no horizontal scroll.
  - `without JavaScript` (rewrite):
    - `/projects/heimdall` shows the Heimdall write-up text.
    - `/experience` shows the State Farm bullet `/400% faster/`.
    - `/about` shows the intro, the five interest captions and the Honors list.
    - The sketches' strokes are visible: `stroke-dashoffset` computes to `0px`.
  - `reduced motion` keeps `diagram is fully drawn immediately`, and adds: the About sketches and the card diagrams are fully drawn immediately.

- [ ] **Step 2: Run and watch them fail or pass**
  - Run: `npx playwright test tests/e2e/quality.spec.ts`
  - Expected: any failures point at real layout gaps. Fix those, not the tests.

- [ ] **Step 3: Fix** whatever the new tests expose, in the owning component's CSS.

- [ ] **Step 4: Run the whole suite**
  - Run: `npx vitest run && npx tsc --noEmit && npm run lint && npx playwright test`
  - Expected: all PASS, and typecheck and lint are clean.

- [ ] **Step 5: Commit**: `test: every page at phone, laptop and big-monitor widths; no-JS and motion checks`
