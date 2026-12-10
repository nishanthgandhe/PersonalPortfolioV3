# Portfolio V3 redesign: warm journal look, Experience, About and Projects

Date: 2026-12-09. Builds on `2026-12-06-portfolio-v3-design.md` (the site) and leaves the chat backend and the Discord loop (`2026-12-09-portfolio-v3-discord-loop-design.md`) as they are.

## Intent

UI feedback from people Nishanth showed the live site:

- The pages leave a lot of empty space on wide screens, and Experience reads like a bullet list. He has a lot of experience, and the page doesn't show it off.
- The About page opens with two long paragraphs nobody will read. It needs more personality.
- The Contact tab and the Resume page repeat what the other tabs already show.
- The look is plain. He picked a warmer "editorial tech journal" direction from refero.design (Monad, Steep, Seline).

The site should still feel like his, not a recruiter tool. It should impress quietly: through good work that's easy to scan, not callouts aimed at hiring managers.

## Goals

1. **The look.** Warm paper replaces the cool blue-white. Small labels use a monospace font, and thin hairlines replace shadows. The navy sidebar, the big grotesk headings and the blueprint diagrams stay.
2. **Sidebar.** GitHub, LinkedIn and Email become icons. The Contact tab is removed. Resume stays as a tab that downloads the PDF.
3. **Experience.** A career chart sits on top, with a timeline list and a detail panel below it.
4. **About me.** A short intro, quick facts, and a scrapbook of pencil-sketch prints for his interests.
5. **Projects.** A grid of cards, each led by its blueprint diagram. Clicking a card opens the whole project in a panel that slides in from the right.
6. **Every page works well** on phones (390 px), laptops (1440 px) and large monitors (2560 px), with no sideways scrolling.

## Non-goals

- No changes to the chat backend, retrieval, prompts, providers, the Discord loop or the database.
- No new facts. Wording only gets shorter, and Nishanth reviews any rewritten copy (see "Copy").
- No dark mode. The "midnight instrument" style was considered and set aside.
- No real photos beyond the existing portrait. He has none of his hobbies.

## Anti-goals (failure even if it works)

- Recruiter-facing UI: role filters, checkboxes, "for recruiters" copy.
- Big bold stat callouts (like a giant "89%"). Numbers stay inside sentences or plain lists.
- Anything selected on page load. Experience opens with no role chosen.
- Cards that grow taller when opened ("Details" toggles). Detail goes in a side panel, one item at a time.
- Layouts that make the experience list look endless, such as a grid of many cards.
- AI-generated or stock photos standing in for photos of him.
- "Résumé" with accents. It is always "Resume".

## Approaches considered

**Look**
- **Warm editorial journal** (chosen): it fits the blueprint diagrams, which already read like figure plates in a journal.
- **Midnight instrument** (Linear-style, all dark): the most common developer-portfolio look, and it mutes the blueprints.
- **Clinical blueprint**: close to what the diagrams already do, so it adds little.

**Experience**
- **A, timeline plus detail panel**: chosen.
- **B, career chart plus cards**: he liked the chart but not the cards, the "Details" toggles or the bold numbers.
- **C, magazine spreads**: these get thin for roles without a strong number.
- **Picked: A with B's chart on top**, nothing preselected, and no bold numbers.

**About me**
- **Snapshot.**
- **Scrapbook**: chosen.
- **Tiles (bento).**
- **Photo problem**: he has no photos of his hobbies, so the scrapbook prints hold pencil sketches instead. They're drawn in the same hand and blue as the diagrams.

**Projects**
- **Diagram plates (cards)**: chosen.
- **List plus hover preview**: rejected. It repeats the Experience layout, and hover doesn't exist on phones.
- **Clicking a card opens a slide-in panel**: this replaces the separate project pages and the current inline expand.

**Mockups**
- The mockups for all of the above are in `.superpowers/brainstorm/37181-1796868863/content/`: `shell-home.html`, `exp-d-combined.html`, `about-b-scrapbook.html` and `proj-a2-panel.html`.
- The generator that built them is `gen.py` in the folder above.
- These files are gitignored references for the look, not code to copy.

## Design

### 1. Look and tokens (`src/styles/tokens.css`, `src/app/layout.tsx`)

- **Reading area colors:**
  - paper `#f5f1e8`
  - cards and panels `#fbf9f4`
  - ink `#16182c`
  - muted `#6b6658`
  - hairlines `#e2dbcb`
- **Unchanged colors:** the accent blue (`#2f5cf0` for text), amber (now `#b5761c` for text on paper), the navy sidebar and the blueprint sheet colors.
- **Monospace:** add JetBrains Mono through `next/font/google` as `--font-mono`. Use it for small labels only: dates, figure numbers, the chat box hint, stack tags, chart axis years and section eyebrows.
- **Unchanged fonts:** Schibsted Grotesk for everything else, and Architects Daughter for the hand-drawn labels.
- **Contrast:** every text color pair must pass WCAG AA on its background. Re-check muted on paper, blue on paper, and amber on paper.
- **Surfaces:** hairline borders, no drop shadows, except the blueprint sheets, which keep their slight lift and tilt.
- **One theme everywhere:** every color goes through the tokens. Today some are hard-coded to the old cool palette and must move to tokens:
  - the chat box background and the fade behind the dock, in `chat.module.css`
  - the selection and scrollbar colors, in `globals.css`
  - the sidebar and phone nav highlight blues
  - The intro, the chat box, its hint and send button, the thread, the source chips, selection and scrollbars all use the new palette.
- **Large monitors (≥1900 px wide):** the root font size grows slightly. Page content keeps a maximum width (about 1240–1320 px, centered) rather than stretching.

### 2. Shell and sidebar

- **Tabs:** Ask me, Projects, Experience, About me, then a hairline divider, then **Resume** with a download icon.
  - Resume is a plain link to `/resume.pdf` with `download`. It never shows as the active tab.
- **Contact:** the tab is removed.
- **Sidebar footer:** GitHub, LinkedIn and Email as icon links.
  - Each has an accessible name ("GitHub", "LinkedIn", "Email").
  - Email uses `mailto:`.
  - The addresses come from `content/resume.md`, as they do now.
- **Old URLs** (permanent redirects in `next.config.ts`):
  - `/resume` → `/resume.pdf`
  - `/contact` → `/`
  - Delete the Resume and Contact pages and their CSS.
- **Phones (≤820 px):** the existing top bar and menu stay. The menu lists the same tabs, plus the three icons and Resume.
- **The active-tab underline** stays as it is.
- **The intro animation:** its motion and timing stay as they are. Its colors follow the new theme: a warm paper page, the chat box in the card color with a warm hairline, ink text, a blue caret and send button, and the hint in mono.

### 3. Experience (`/experience`)

**The chart, on top:**
- Every role is a horizontal bar on a 2022 → now axis, in start-date order (newest at the top).
- Work bars are blue and Leadership and research bars are amber. A legend sits underneath.
- "Present" ends at the current month.
- Bars are buttons labelled with the company. The label sits after the bar, or before it when the bar reaches the right edge.
- Unselected bars are faded. The hovered bar and its row are a little darker. The selected bar is solid, with a bold label.

**Below the chart, two columns:**
- **Left: the timeline list.** Year markers, a dot per role, company, role and dates.
  - Work comes first, newest first.
  - Then the heading "Leadership and research" and its roles.
- **Right: the detail panel.** It stays in view while the list scrolls (sticky).
  - It shows the dates, company, role, the one-line summary, every bullet, and "Ask me about <company> →". That link asks "What did you do at <company>?". It works like the current "Ask me about it" link in `ProjectList.tsx`: the href is `/?q=…` and a click calls `ask()`.
  - It has no headline numbers.

**Selection:**
- On load, nothing is selected. The panel shows a dashed outline that says "Pick a role on the chart or the list to see what I did there."
- Clicking a bar or a row selects that role in both places.
- Clicking a bar while the panel is off screen scrolls the panel into view.
- `/experience#<slug>` selects that role on load. Chat source chips use this link today (`OpenFromHash`).
- Without JavaScript, every role's details render in order under the list, so nothing is hidden.

**Phones:**
- The chart stays: bars scale to the width, and labels stay readable at 11 px.
- The list is one column.
- Tapping a role opens its details in a sheet that slides up from the bottom (up to about 78% of the screen height). The sheet has a Close button, and Esc and Back also close it.
- There's no empty-state outline on phones.

### 4. About me (`/about`)

**Top section:**
- Left: "About me" and a short intro of about two sentences, then a quick-facts row: Based in, Graduating, Speaks, Program.
- Right: the portrait as a tilted print with a handwritten caption.

**"When I'm not coding":**
- One print for each interest in `content/interests.md`.
- Each print is a slightly tilted card holding a blue-pencil sketch on graph paper, with a handwritten caption.
- Prints straighten on hover.
- The sketches draw themselves in, stroke by stroke and print by print, the first time the row scrolls into view. With reduced motion they show complete.
- **Sketch subjects:**
  - manga: an open book with panels and a speech bubble
  - cooking: a pan with an egg, and steam
  - pickleball: a paddle and a ball
  - projects: a laptop with a terminal prompt and a spark
  - music: headphones and a note
- The sketches are inline SVG in the diagrams' style (`pathLength="1"` strokes, ordered with `--i`).
- An interest with no matching sketch gets a generic doodle, so adding an interest never breaks the page.

**Bottom section, two columns:**
- **Classes:** the groups from `content/classes.md` as small tags.
- **Honors:** a card listing the honors from `content/facts.md`.

**Where the content lives:**
- **Short intro:** a new `intro` field in `content/about.md` front matter.
- **Full bio:** stays as the body of `content/about.md`. The chat keeps answering from it, but it isn't shown on the page.
- **Quick facts:** a new `facts` list in the same front matter, as label and value pairs.
- **Honors:** a list the page can read directly, in the front matter of `content/facts.md` or its own short note. This is the builder's call.
- All of these are validated by the content schema, like every other content file.

**Phones:**
- One column, with the portrait print above the intro.
- Interest prints in two columns.
- Classes, then Honors.

### 5. Projects (`/projects` and `/projects/<slug>`)

**The grid:**
- A grid of cards for the main projects (the ones with a diagram, in `order`).
- Each card shows its blueprint diagram at the top, with a mono "Fig. N · caption" label, then the title, date, summary and full stack tags.
- Each diagram draws itself in the first time its card scrolls into view, then stays drawn.
- Columns fill the width: 2 on a laptop, 3–4 on a big monitor, 1 on a phone.
- **More projects** stays below as a compact two-column list (one on phones), with title, date, summary, stack and the Play, GitHub and Live links.

**The project panel:**
- Clicking a card opens a panel that slides in from the right, over a dimmed and blurred Projects page.
- The panel is about 64% of the window wide on laptops, at most 860 px, and full screen on phones.
- **A top bar** with "Projects / <title>" and a close button.
- **Panel contents, in order:**
  - date and figure number
  - title and summary
  - stack tags and links
  - the blueprint sheet, which draws in once the panel has slid open
  - Results, as a plain bulleted list (value and label in one line, no big numbers)
  - the full write-up, rendered from the project's markdown
  - at the bottom, "Ask me about <title> →" and "Next: <title> →" (it wraps from the last project to the first)
    - "Ask me about" uses the project's existing `askQuestion`, like the current link. It closes the panel, then asks.
  - a project marked `placeholder` keeps its "More details soon." line
- **Closing:** the close button, Esc, clicking the dimmed area, or the browser Back button.
- **Focus:** the panel is a dialog with focus kept inside it. Focus moves to the close button when the panel opens, and back to the card that opened it when it closes.
- **The page behind** doesn't scroll while the panel is open.
- **Layering:** the panel and the Experience phone sheet sit above the fixed chat box. The chat box comes back when they close.

**Addresses and links:**
- Opening a project pushes `/projects/<slug>` into the address bar, so the link can be shared and Back closes the panel. "Next" also pushes.
- `/projects/<slug>` loaded directly renders the grid with that project's panel already open. It works without JavaScript, because the server renders it open.
- An unknown slug shows the existing not-found page.
- How the open panel is routed (a Next.js intercepting route, the current `[slug]` page, or a client panel) is the builder's call, within the requirements above. Read the Next 16 docs in `node_modules/next/dist/docs/` first.
- The separate project-page layout and the current expand-in-place list are removed. Panel and direct load share one component.
- Chat source chips keep their links: `/projects/<slug>` for main projects and `/projects#<slug>` for More projects, which scrolls to and briefly highlights the entry, as it does now.

### 6. Chat source links affected by removed pages

- **Resume passages:** their chip links to `/resume.pdf`, not `/resume`.
- **Contact passages:**
  - Email, LinkedIn and GitHub link straight to the address or profile (`mailto:` or the URL).
  - Phone and Location link to `/about`.
  - This needs a link per section, where today there's one link per source.
- Re-sync the content after the change. The sync updates only passages whose text or link changed.

### 7. Copy

- **The new short intro is drafted by me** from his bio. Nishanth reviews it before merge:
  > "Howdy! I'm a senior studying Computer Science at Texas A&M in the Engineering Honors Program, with a minor in Statistics and AI in Business. I like using AI, cybersecurity and software to take on real problems, and after I graduate in May 2027 I want to join a team that's as into technology as I am."
- **Quick facts and honors** come only from facts already in his notes.
- **Experience** copy is unchanged.

## Constraints

- **Stack and cost:** Next.js 16.5 with CSS Modules and the existing tests (Vitest, Playwright). The site still costs $0 to run, and no paid fonts or services are added.
- **Motion:** respect `prefers-reduced-motion` everywhere. Drawings show complete, and slides become instant or simple fades.
- **Accessibility:**
  - Chart bars, rows and cards are reachable and usable by keyboard.
  - The panel and the sheet are proper dialogs.
  - The icons have names.
  - Contrast passes AA.
- **Without JavaScript:** every page still shows all its content.
- **Tests (Playwright, at 390, 1440 and 2560 px):**
  - the intro still plays and hands over, with the page background in the new paper color
  - no page scrolls sideways
  - the Experience flows: nothing selected on load, a bar or row click opens the role, `#slug` selects it, and the phone sheet opens and closes
  - the Projects panel: it opens, the URL changes, Back and Esc close it, Next works, and a direct load opens it
  - the redirects
  - the sidebar icons and the Resume download
- Existing tests for the removed pages are deleted or rewritten. All unit and browser tests must pass.

## Left to the builder

- Component boundaries and file layout.
- How the project panel is routed, within §5's requirements.
- Exact animation timings, within the feel of the mockups.
- The generic fallback doodle.
- Where the honors list lives.
- How the chart computes positions.
