import "server-only";
import {
  CONTENT_DIR, NOTE_NAMES, getJobs, getNote, getProjects, getResume, markdownToText, resumeBlocks,
} from "@/lib/content/load";

export type Passage = { id: string; sourceId: string; title: string; href: string; heading: string; text: string };

export const MAX_PASSAGE_CHARS = 1200;

type Section = { heading: string; text: string };

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "section";

/** Splits markdown at ## / ### headings; text before the first heading joins `first`. */
function sections(markdown: string, first: Section): Section[] {
  const out: Section[] = [{ ...first }];
  let current = out[0];
  let buf: string[] = [];
  const flush = () => {
    const text = markdownToText(buf.join("\n"));
    if (text) current.text = [current.text, text].filter(Boolean).join("\n");
    buf = [];
  };
  for (const line of markdown.split("\n")) {
    const m = /^#{2,3}\s+(.+?)\s*#*\s*$/.exec(line);
    if (m) {
      flush();
      current = { heading: m[1], text: "" };
      out.push(current);
    } else {
      buf.push(line);
    }
  }
  flush();
  return out.filter((s) => s.text.trim());
}

/** Cuts text into pieces that fit `limit`, preferring paragraph, then sentence, then word boundaries. */
function fit(text: string, limit: number): string[] {
  if (text.length <= limit) return [text];
  const units = text.split(/\n+/).flatMap((p) => (p.length <= limit ? [p] : p.split(/(?<=[.!?])\s+/)))
    .flatMap((s) => {
      if (s.length <= limit) return [s];
      const words = s.split(/\s+/);
      const parts: string[] = [];
      let cur = "";
      for (const w of words) {
        if (cur && cur.length + 1 + w.length > limit) { parts.push(cur); cur = w; } else cur = cur ? `${cur} ${w}` : w;
      }
      if (cur) parts.push(cur);
      return parts;
    });
  const chunks: string[] = [];
  let cur = "";
  for (const u of units) {
    if (cur && cur.length + 1 + u.length > limit) { chunks.push(cur); cur = u; } else cur = cur ? `${cur}\n${u}` : u;
  }
  if (cur) chunks.push(cur);
  return chunks;
}

function toPassages(sourceId: string, title: string, href: string, secs: Section[]): Passage[] {
  const out: Passage[] = [];
  const used = new Map<string, number>();
  for (const s of secs) {
    const header = `${title} — ${s.heading}\n`;
    for (const piece of fit(s.text.trim(), MAX_PASSAGE_CHARS - header.length)) {
      const key = slug(s.heading);
      const n = used.get(key) ?? 0;
      used.set(key, n + 1);
      out.push({ id: `${sourceId}#${key}-${n}`, sourceId, title, href, heading: s.heading, text: header + piece });
    }
  }
  return out;
}

/** Every piece of content the chat may answer from, in heading-sized passages. */
export function getPassages(dir: string = CONTENT_DIR): Passage[] {
  const projects = getProjects(dir).flatMap((p) => {
    const overview = [
      p.summary,
      p.results.map((r) => `${r.value} ${r.label}`).join(". "),
      p.stack.length ? `Stack: ${p.stack.join(", ")}.` : "",
      p.links.length ? `Links: ${p.links.map((l) => l.label).join(", ")}.` : "",
      p.date ? `When: ${p.date}.` : "",
    ].filter(Boolean).join("\n");
    const href = p.more ? `/projects#${p.slug}` : `/projects/${p.slug}`;
    return toPassages(`project:${p.slug}`, p.title, href, sections(p.bodyMarkdown, { heading: "Overview", text: overview }));
  });
  const jobs = getJobs(dir).flatMap((j) => {
    const title = `${j.role}, ${j.company}`;
    const overview = `${j.role} at ${j.company} (${j.start} to ${j.end}).\n${j.summary}`;
    return toPassages(`job:${j.slug}`, title, `/experience#${j.slug}`, sections(j.bodyMarkdown, { heading: "Overview", text: overview }));
  });
  // Placeholder notes hold instructions to the owner, not facts, so the chat never sees them.
  const notes = NOTE_NAMES.map((n) => getNote(n, dir)).filter((n) => !n.placeholder).flatMap((n) => {
    if (n.name === "resume") return toPassages("note:resume", n.title, "/resume.pdf", resumeBlocks(getResume(dir)));
    // A short note stays whole, with its subheadings kept as labels: split into tiny pieces, a question
    // like "what classes have you taken?" only reached two of them.
    const whole = markdownToText(n.bodyMarkdown.replace(/^#{2,3}\s+(.+?)\s*#*\s*$/gm, "\n$1:\n"));
    if (`${n.title} — ${n.title}\n${whole}`.length <= MAX_PASSAGE_CHARS) {
      return toPassages(`note:${n.name}`, n.title, "/about", [{ heading: n.title, text: whole }]);
    }
    return toPassages(`note:${n.name}`, n.title, "/about", sections(n.bodyMarkdown, { heading: n.title, text: "" }));
  });
  return [...projects, ...jobs, ...notes, ...contactPassages(dir)];
}

/**
 * One small passage per way to reach me, each linking straight to that channel (the Contact page is gone). Inside a longer block, keyword
 * questions ("whats his linkedin") ranked the contact details 5th to 23rd; alone, they come first.
 */
function contactPassages(dir: string): Passage[] {
  const r = getResume(dir);
  const link = (re: RegExp) => r.links.find((l) => re.test(l.href))?.href;
  const email = link(/^mailto:/)?.replace(/^mailto:/, "");
  const linkedin = link(/linkedin\.com/i);
  const github = link(/github\.com/i);
  const ways: ({ title: string; href: string; text: string } | null)[] = [
    email ? { title: "Email", href: `mailto:${email}`, text: `My email address is ${email}. Email is the best way to contact or reach me.` } : null,
    r.phone ? { title: "Phone", href: "/about", text: `My phone number is ${r.phone}. You can call or text me.` } : null,
    linkedin ? { title: "LinkedIn", href: linkedin, text: `My LinkedIn profile is ${linkedin}.` } : null,
    github ? { title: "GitHub", href: github, text: `My GitHub profile, with my code and projects, is ${github}.` } : null,
    r.location ? { title: "Location", href: "/about", text: `I live and am based in the ${r.location}.` } : null,
  ];
  // Ids stay `note:contact#<channel>-0`; the title names the channel so each source chip says where it goes.
  return ways.flatMap((w) => (w ? toPassages("note:contact", `Contact: ${w.title}`, w.href, [{ heading: w.title, text: w.text }]) : []));
}
