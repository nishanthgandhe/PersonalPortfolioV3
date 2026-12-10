import MoreProjects from "@/components/projects/MoreProjects";
import ProjectGrid from "@/components/projects/ProjectGrid";
import { getMoreProjectViews, getProjectViews } from "@/components/projects/views";
import styles from "../page.module.css";

export const metadata = { title: "Projects" };

export default function ProjectsPage() {
  return (
    <div className={styles.wide}>
      <h1 className={styles.h1}>Projects</h1>
      <ProjectGrid projects={getProjectViews()} />
      <MoreProjects projects={getMoreProjectViews()} />
    </div>
  );
}
