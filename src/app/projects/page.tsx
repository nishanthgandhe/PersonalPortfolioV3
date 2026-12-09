import MoreProjects from "@/components/projects/MoreProjects";
import ProjectList from "@/components/projects/ProjectList";
import { getMoreProjectViews, getProjectViews } from "@/components/projects/views";
import styles from "./projects.module.css";

export const metadata = { title: "Projects" };

export default function ProjectsPage() {
  return (
    <>
      <h1 className={styles.h1}>Projects</h1>
      <ProjectList projects={getProjectViews()} />
      <MoreProjects projects={getMoreProjectViews()} />
    </>
  );
}
