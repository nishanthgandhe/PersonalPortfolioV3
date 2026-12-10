import { z } from "zod";

const link = z.object({ label: z.string().min(1), href: z.string().min(1) });
const result = z.object({ value: z.coerce.string().min(1), label: z.string().min(1) });

export const projectFrontmatter = z.object({
  title: z.string().min(1),
  slug: z.string().min(1).optional(),
  summary: z.string().min(1),
  date: z.coerce.string().min(1),
  order: z.number(),
  featured: z.boolean(),
  stack: z.array(z.string()).default([]),
  links: z.array(link).default([]),
  results: z.array(result).default([]),
  diagram: z.object({ figure: z.string().min(1), caption: z.string().min(1) }).optional(),
  more: z.boolean().default(false), // smaller hobby work, listed compactly under "More projects"
  placeholder: z.boolean().default(false),
});

export const jobFrontmatter = z.object({
  company: z.string().min(1),
  slug: z.string().min(1).optional(),
  role: z.string().min(1),
  start: z.coerce.string().min(1),
  end: z.coerce.string().min(1),
  order: z.number(),
  summary: z.string().min(1),
  section: z.enum(["work", "leadership"]).default("work"), // leadership: the "Leadership and research" section on Experience
  resume: z.boolean().default(true), // false: Experience and the chat only; the Resume page mirrors the PDF
  diagram: z.object({ title: z.string().min(1).optional(), label: z.string().min(1).optional(), date: z.coerce.string().min(1).optional(), figure: z.string().min(1), caption: z.string().min(1) }).optional(),
  placeholder: z.boolean().default(false),
});

export const noteFrontmatter = z.object({
  title: z.string().min(1),
  fullName: z.string().optional(),
  tagline: z.string().optional(),
  intro: z.string().optional(),
  summary: z.string().optional(),
  facts: z.array(z.object({ label: z.string().min(1), value: z.string().min(1) })).default([]), // About's quick facts
  links: z.array(link).default([]),
  placeholder: z.boolean().default(false),
});

export const resumeFrontmatter = noteFrontmatter.extend({
  phone: z.string().optional(),
  location: z.string().optional(),
  education: z.array(z.object({
    school: z.string().min(1),
    location: z.string().optional(),
    degree: z.string().min(1),
    date: z.coerce.string().min(1),
    details: z.array(z.string()).default([]),
  })).default([]),
  skills: z.array(z.object({ label: z.string().min(1), items: z.array(z.string().min(1)).min(1) })).default([]),
  certifications: z.array(z.string().min(1)).default([]),
  activities: z.array(z.object({
    org: z.string().min(1),
    role: z.string().min(1),
    location: z.string().optional(),
    start: z.coerce.string().min(1),
    end: z.coerce.string().min(1),
    bullets: z.array(z.string()).default([]),
  })).default([]),
  projects: z.array(z.string().min(1)).default([]), // project slugs, in Resume order
});

export const suggestedFrontmatter = z.object({ questions: z.array(z.string().min(1)).min(1) });

export type Link = z.infer<typeof link>;
export type Result = z.infer<typeof result>;

type Body = { bodyHtml: string; bodyText: string; bodyMarkdown: string };

export type Project = Omit<z.infer<typeof projectFrontmatter>, "slug"> & { slug: string } & Body;
export type Job = Omit<z.infer<typeof jobFrontmatter>, "slug"> & { slug: string } & Body;
export type NoteName = "resume" | "about" | "classes" | "interests" | "facts";
export type Note = z.infer<typeof noteFrontmatter> & { name: NoteName } & Body;
export type Resume = z.infer<typeof resumeFrontmatter> & { bodyHtml: string; bodyText: string };
export type ContentDocument = { id: string; kind: "project" | "job" | "note"; title: string; href: string; text: string };
