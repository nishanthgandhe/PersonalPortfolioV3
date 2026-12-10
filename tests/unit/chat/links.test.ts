import { expect, test } from "vitest";
import { isAppRoute } from "@/components/chat/links";

test("site pages are app routes; files, mail and other sites are not", () => {
  expect(isAppRoute("/projects/heimdall")).toBe(true);
  expect(isAppRoute("/experience#capital-one")).toBe(true);
  expect(isAppRoute("/")).toBe(true);
  expect(isAppRoute("/resume.pdf")).toBe(false);
  expect(isAppRoute("mailto:a@b.c")).toBe(false);
  expect(isAppRoute("https://linkedin.com/in/x")).toBe(false);
  expect(isAppRoute("//evil.example")).toBe(false);
});
