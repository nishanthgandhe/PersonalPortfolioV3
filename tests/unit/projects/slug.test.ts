import { expect, test } from "vitest";
import { projectSlugFromPath } from "@/components/projects/slug";

test("only /projects/<slug> names an open project", () => {
  expect(projectSlugFromPath("/projects/heimdall")).toBe("heimdall");
  expect(projectSlugFromPath("/projects/heimdall/")).toBe("heimdall");
  expect(projectSlugFromPath("/projects")).toBeUndefined();
  expect(projectSlugFromPath("/experience")).toBeUndefined();
  expect(projectSlugFromPath("/projects/a/b")).toBeUndefined();
});
