import { notFound } from "next/navigation";
import { Suspense } from "react";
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
  return p ? { title: p.title, description: p.summary } : {};
}

async function OpenProject({ params }: { params: PageProps<"/projects/[slug]">["params"] }) {
  const { slug } = await params;
  if (!getProject(slug)) notFound();
  return <ProjectList projects={getProjectViews()} openSlug={slug} />;
}

// Partial Prefetching: the heading and closed list are the instant shell; the URL picks which one opens.
export default function ProjectPage({ params }: PageProps<"/projects/[slug]">) {
  return (
    <>
      <h1 className={styles.h1}>Projects</h1>
      <Suspense fallback={<ProjectList projects={getProjectViews()} />}>
        <OpenProject params={params} />
      </Suspense>
    </>
  );
}
