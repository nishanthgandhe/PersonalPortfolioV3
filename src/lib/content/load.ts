import "server-only";
import fs from "node:fs";
import path from "node:path";
import matter from "gray-matter";
import { marked } from "marked";
import type { z } from "zod";
import {
  jobFrontmatter, noteFrontmatter, projectFrontmatter, resumeFrontmatter, suggestedFrontmatter,
  type ContentDocument, type Job, type Note, type NoteName, type Project, type Resume,
} from "./schema";

const ROOT = process.cwd();
export const CONTENT_DIR = path.join(ROOT, "content");
export const NOTE_NAMES: NoteName[] = ["resume", "about", "classes", "interests", "facts"];

export class ContentError extends Error {
  constructor(file: string, detail: string) {
    super(`${file}: ${detail}`);
    this.name = "ContentError";
  }
}

function publicDir(dir: string) {
  return path.resolve(dir) === CONTENT_DIR ? path.join(ROOT, "public") : path.join(dir, "public");
}

export function diagramPath(dir: string, slug: string) {
  return path.join(publicDir(dir), "diagrams", `${slug}.svg`);
}

/** Markdown to plain text, for the chat and for passages. */
export function markdownToText(markdown: string): string {
  return htmlToText(marked.parse(markdown, { async: false }) as string);
}

function htmlToText(html: string): string {
  return html.replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/&#39;/g, "'")
    .replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/\s+/g, " ").trim();
}

function renderBody(markdown: string) {
  const bodyHtml = marked.parse(markdown, { async: false }) as string;
  return { bodyHtml, bodyText: htmlToText(bodyHtml), bodyMarkdown: markdown };
}

function readFile<S extends z.ZodTypeAny>(file: string, schema: S) {
  if (!fs.existsSync(file)) throw new ContentError(file, "file not found");
  let parsedFile: matter.GrayMatterFile<string>;
  try {
    parsedFile = matter(fs.readFileSync(file, "utf8"));
  } catch (e) {
    throw new ContentError(file, `frontmatter YAML: ${(e as Error).message}`);
  }
  const { data, content } = parsedFile;
  const parsed = schema.safeParse(data);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `${i.path.join(".") || "(root)"} ${i.message}`).join("; ");
    throw new ContentError(file, `invalid frontmatter: ${issues}`);
  }
  return { data: parsed.data as z.infer<S>, content, ...renderBody(content) };
}

function readDir<S extends z.ZodTypeAny>(dir: string, schema: S) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter((f) => f.endsWith(".md")).sort().map((f) => {
    const file = path.join(dir, f);
    return { file, fileSlug: f.replace(/\.md$/, ""), ...readFile(file, schema) };
  });
}

function assertUniqueSlugs(items: { slug: string; file: string }[]) {
  const seen = new Map<string, string>();
  for (const { slug, file } of items) {
    const prior = seen.get(slug);
    if (prior) throw new ContentError(file, `duplicate slug "${slug}" (also used by ${prior})`);
    seen.set(slug, file);
  }
}

export function getProjects(dir: string = CONTENT_DIR): Project[] {
  const items = readDir(path.join(dir, "projects"), projectFrontmatter).map(({ file, fileSlug, data, bodyHtml, bodyText, bodyMarkdown }) => {
    const slug = data.slug ?? fileSlug;
    if (data.diagram && !fs.existsSync(diagramPath(dir, slug))) {
      throw new ContentError(file, `declares a diagram but ${diagramPath(dir, slug)} is missing (public/diagrams/${slug}.svg)`);
    }
    return { file, project: { ...data, slug, bodyHtml, bodyText, bodyMarkdown } as Project };
  });
  assertUniqueSlugs(items.map((i) => ({ slug: i.project.slug, file: i.file })));
  return items.map((i) => i.project).sort((a, b) => a.order - b.order);
}

export function getProject(slug: string, dir: string = CONTENT_DIR): Project | undefined {
  return getProjects(dir).find((p) => p.slug === slug);
}

export function getJobs(dir: string = CONTENT_DIR): Job[] {
  const items = readDir(path.join(dir, "jobs"), jobFrontmatter).map(({ file, fileSlug, data, bodyHtml, bodyText, bodyMarkdown }) => {
    const slug = data.slug ?? fileSlug;
    if (data.diagram && !fs.existsSync(diagramPath(dir, slug))) {
      throw new ContentError(file, `declares a diagram but ${diagramPath(dir, slug)} is missing (public/diagrams/${slug}.svg)`);
    }
    return { file, job: { ...data, slug, bodyHtml, bodyText, bodyMarkdown } as Job };
  });
  assertUniqueSlugs(items.map((i) => ({ slug: i.job.slug, file: i.file })));
  // Jobs first, then leadership and research; each in its own order.
  const rank = (j: Job) => (j.section === "leadership" ? 1 : 0);
  return items.map((i) => i.job).sort((a, b) => rank(a) - rank(b) || a.order - b.order);
}

export function getNote(name: NoteName, dir: string = CONTENT_DIR): Note {
  const { data, bodyHtml, bodyText, bodyMarkdown } = readFile(path.join(dir, `${name}.md`), noteFrontmatter);
  return { ...data, name, bodyHtml, bodyText, bodyMarkdown };
}

export function getResume(dir: string = CONTENT_DIR): Resume {
  const file = path.join(dir, "resume.md");
  const { data, bodyHtml, bodyText } = readFile(file, resumeFrontmatter);
  const known = new Set(getProjects(dir).map((p) => p.slug));
  const unknown = data.projects.filter((s) => !known.has(s));
  if (unknown.length) throw new ContentError(file, `projects lists unknown slug(s): ${unknown.join(", ")}`);
  return { ...data, bodyHtml, bodyText };
}

/** The Resume's structured fields as plain-sentence blocks, so the chat can answer from them too. */
function contactSentence(r: Resume): string {
  const email = r.links.find((l) => l.href.startsWith("mailto:"))?.href.replace(/^mailto:/, "");
  const ways = [email ? `by email at ${email}` : "", r.phone ? `by phone at ${r.phone}` : ""].filter(Boolean);
  return ways.length ? `You can contact me ${ways.join(" or ")}.` : "";
}

export function resumeBlocks(r: Resume): { heading: string; text: string }[] {
  const lines = (xs: (string | undefined)[]) => xs.filter(Boolean).join("\n");
  return [
    // Plain sentences, so questions like "what's your email?" or "where are you based?" find this block.
    { heading: "About and contact", text: lines([
      r.summary,
      contactSentence(r),
      r.location ? `I'm based in ${r.location}.` : "",
      ...r.links.filter((l) => !l.href.startsWith("mailto:")).map((l) => `My ${l.label} is ${l.href}.`),
      r.bodyText,
    ]) },
    { heading: "Education", text: lines(r.education.map((e) => `Education: ${e.degree}, ${e.school}${e.location ? ` (${e.location})` : ""}, ${e.date}. ${e.details.join(". ")}`)) },
    { heading: "Skills", text: lines([
      ...r.skills.map((s) => `${s.label}: ${s.items.join(", ")}.`),
      r.certifications.length ? `Certifications: ${r.certifications.join(", ")}.` : "",
    ]) },
    { heading: "Activities", text: lines(r.activities.map((a) => `${a.role}, ${a.org} (${a.start} to ${a.end}). ${a.bullets.join(" ")}`)) },
  ].filter((b) => b.text);
}

/** The Resume as plain sentences. */
export function resumeText(r: Resume): string {
  return resumeBlocks(r).map((b) => b.text).join("\n");
}

export function getSuggestedQuestions(dir: string = CONTENT_DIR): string[] {
  return readFile(path.join(dir, "suggested-questions.md"), suggestedFrontmatter).data.questions;
}

export function getDiagramSvg(slug: string, dir: string = CONTENT_DIR): string | undefined {
  const file = diagramPath(dir, slug);
  return fs.existsSync(file) ? fs.readFileSync(file, "utf8") : undefined;
}

export function getAllDocuments(dir: string = CONTENT_DIR): ContentDocument[] {
  const projects = getProjects(dir).map((p) => ({
    id: `project:${p.slug}`, kind: "project" as const, title: p.title, href: p.more ? `/projects#${p.slug}` : `/projects/${p.slug}`,
    text: [p.summary, p.bodyText, p.results.map((r) => `${r.value} ${r.label}`).join(". "), p.stack.join(", ")].filter(Boolean).join("\n"),
  }));
  const jobs = getJobs(dir).map((j) => ({
    id: `job:${j.slug}`, kind: "job" as const, title: `${j.role}, ${j.company}`, href: `/experience#${j.slug}`,
    text: [`${j.role} at ${j.company} (${j.start} to ${j.end}).`, j.summary, j.bodyText].join("\n"),
  }));
  // Placeholder notes hold instructions to the owner, not facts, so the chat never sees them.
  const notes = NOTE_NAMES.map((n) => getNote(n, dir)).filter((n) => !n.placeholder).map((n) => ({
    id: `note:${n.name}`, kind: "note" as const, title: n.title, href: n.name === "resume" ? "/resume.pdf" : "/about",
    text: n.name === "resume" ? resumeText(getResume(dir)) : n.bodyText,
  }));
  return [...projects, ...jobs, ...notes];
}

const bullet = (line: string) => /^[-*]\s+(.+)$/.exec(line.trim())?.[1].trim();

/** The top-level bullets of a markdown body, in order. */
export function listItems(markdown: string): string[] {
  return markdown.split("\n").filter((l) => /^[-*]\s/.test(l)).map((l) => bullet(l)!).filter(Boolean);
}

/** The bullets under `## heading` (or `###`), up to the next heading. */
export function sectionList(markdown: string, heading: string): string[] {
  const out: string[] = [];
  let inside = false;
  for (const line of markdown.split("\n")) {
    const h = /^#{2,3}\s+(.+?)\s*#*\s*$/.exec(line);
    if (h) { inside = h[1].trim().toLowerCase() === heading.toLowerCase(); continue; }
    const b = inside ? bullet(line) : undefined;
    if (b) out.push(b);
  }
  return out;
}

/** Each `###` heading with the bullets under it. */
export function groupedLists(markdown: string): { group: string; items: string[] }[] {
  const out: { group: string; items: string[] }[] = [];
  for (const line of markdown.split("\n")) {
    const h = /^###\s+(.+?)\s*#*\s*$/.exec(line);
    if (h) { out.push({ group: h[1].trim(), items: [] }); continue; }
    const b = bullet(line);
    if (b && out.length) out[out.length - 1].items.push(b);
  }
  return out;
}
