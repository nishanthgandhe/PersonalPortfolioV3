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
  placeholder: z.boolean().default(false),
});

export const noteFrontmatter = z.object({
  title: z.string().min(1),
  fullName: z.string().optional(),
  tagline: z.string().optional(),
  intro: z.string().optional(),
  summary: z.string().optional(),
  links: z.array(link).default([]),
  placeholder: z.boolean().default(false),
});

export const suggestedFrontmatter = z.object({ questions: z.array(z.string().min(1)).min(1) });

export type Link = z.infer<typeof link>;
export type Result = z.infer<typeof result>;

type Body = { bodyHtml: string; bodyText: string };

export type Project = Omit<z.infer<typeof projectFrontmatter>, "slug"> & { slug: string } & Body;
export type Job = Omit<z.infer<typeof jobFrontmatter>, "slug"> & { slug: string } & Body;
export type NoteName = "resume" | "about" | "classes" | "interests" | "facts";
export type Note = z.infer<typeof noteFrontmatter> & { name: NoteName } & Body;
export type ContentDocument = { id: string; kind: "project" | "job" | "note"; title: string; href: string; text: string };
