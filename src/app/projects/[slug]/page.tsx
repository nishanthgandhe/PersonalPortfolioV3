import { notFound } from "next/navigation";
import ProjectList from "@/components/projects/ProjectList";
import { getProjectViews } from "@/components/projects/views";
import { getProject, getProjects } from "@/lib/content/load";
import styles from "../projects.module.css";

export function generateStaticParams() {
  return getProjects().map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: PageProps<"/projects/[slug]">) {
  const { slug } = await params;
  const p = getProject(slug);
  return p ? { title: `${p.title} · Nishanth Gandhe`, description: p.summary } : {};
}

export default async function ProjectPage({ params }: PageProps<"/projects/[slug]">) {
  const { slug } = await params;
  if (!getProject(slug)) notFound();
  return (
    <>
      <h1 className={styles.h1}>Projects</h1>
      <ProjectList projects={getProjectViews()} openSlug={slug} />
    </>
  );
}
