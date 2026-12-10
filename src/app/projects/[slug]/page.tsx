import { notFound } from "next/navigation";
import MoreProjects from "@/components/projects/MoreProjects";
import ProjectGrid from "@/components/projects/ProjectGrid";
import { getMoreProjectViews, getProjectViews } from "@/components/projects/views";
import { getProject, getProjects } from "@/lib/content/load";
import styles from "../../page.module.css";

export function generateStaticParams() {
  return getProjects().filter((p) => !p.more).map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: PageProps<"/projects/[slug]">) {
  const { slug } = await params;
  const p = getProject(slug);
  return p && !p.more ? { title: p.title, description: p.summary } : {};
}

// Every project is listed in generateStaticParams, so each page prerenders with its panel already open:
// a shared link shows the whole project even before (or without) JavaScript.
export default async function ProjectPage({ params }: PageProps<"/projects/[slug]">) {
  const { slug } = await params;
  const p = getProject(slug);
  if (!p || p.more) notFound(); // "more" projects have no page of their own
  return (
    <div className={styles.wide}>
      <h1 className={styles.h1}>Projects</h1>
      <ProjectGrid projects={getProjectViews()} openSlug={slug} />
      <MoreProjects projects={getMoreProjectViews()} anchors={false} />
    </div>
  );
}
