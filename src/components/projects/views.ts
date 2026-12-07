import "server-only";
import { getDiagramSvg, getProjects, getSuggestedQuestions } from "@/lib/content/load";
import type { Project } from "@/lib/content/schema";

export type ProjectView = Pick<Project, "slug" | "title" | "summary" | "date" | "stack" | "links" | "results" | "bodyHtml" | "placeholder"> & {
  diagram?: { svg: string; figure: string; caption: string };
  askQuestion?: string;
};

export function getProjectViews(): ProjectView[] {
  const questions = getSuggestedQuestions();
  return getProjects().filter((p) => !p.more).map((p) => {
    const svg = p.diagram ? getDiagramSvg(p.slug) : undefined;
    const suggested = questions.find((q) => q.toLowerCase().includes(p.title.toLowerCase()));
    return {
      slug: p.slug, title: p.title, summary: p.summary, date: p.date, stack: p.stack, links: p.links,
      results: p.results, bodyHtml: p.bodyHtml, placeholder: p.placeholder,
      diagram: p.diagram && svg ? { svg, ...p.diagram } : undefined,
      askQuestion: suggested ?? (p.featured ? `Tell me about ${p.title}` : undefined),
    };
  });
}

export type MoreProjectView = Pick<Project, "slug" | "title" | "summary" | "date" | "stack" | "links">;

export function getMoreProjectViews(): MoreProjectView[] {
  return getProjects().filter((p) => p.more).map(({ slug, title, summary, date, stack, links }) => ({ slug, title, summary, date, stack, links }));
}
