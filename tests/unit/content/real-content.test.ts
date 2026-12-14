import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { getAllDocuments, getJobs, getNote, getProjects, getResume, getSuggestedQuestions } from "@/lib/content/load";

test("real content validates", () => {
  expect(getProjects().filter((p) => !p.more).length).toBe(12);
  expect(getProjects().filter((p) => p.more).length).toBe(10);
  expect(getJobs().length).toBe(12);
  for (const n of ["resume", "about", "classes", "interests", "facts"] as const) expect(getNote(n).title).toBeTruthy();
  expect(getSuggestedQuestions().length).toBeGreaterThanOrEqual(4);
});

test("featured projects: the six from the spec, with this site's chat second", () => {
  expect(getProjects().filter((p) => p.featured).map((p) => p.slug)).toEqual(
    ["heimdall", "site-chat", "cryptopipeline", "clinical-nlp", "xmlgenius", "unisim-mcp", "stellar-fingerprints"]);
});

test("this site's chat is written up, links its repo, and has a diagram", () => {
  const p = getProjects().find((x) => x.slug === "site-chat");
  expect(p?.title).toBe("NishanthLM"); // the slug stays site-chat so shared links keep working
  expect(p?.links.map((l) => l.href)).toContain("https://github.com/nishanthgandhe/PersonalPortfolioV3");
  expect(p?.diagram).toBeTruthy();
  expect(p?.bodyText).toMatch(/pgvector[\s\S]*Discord/);
});

test("CryptoPipeline matches the revised repo: honest results, no deployment claims", () => {
  const p = getProjects().find((x) => x.slug === "cryptopipeline")!;
  const all = JSON.stringify(p);
  expect(all).not.toMatch(/99\.9|200 ms|uptime|RSI|MACD|Bollinger/);
  expect(p.links.map((l) => l.label)).toEqual(["GitHub"]);
  expect(p.results.map((r) => r.value)).toContain("0 of 22");
  expect(p.bodyText).toMatch(/naive/);
  expect(p.date).toBe("2025–26");
  const svg = readFileSync("public/diagrams/cryptopipeline.svg", "utf8");
  expect(svg).not.toMatch(/22 models|retrains itself|200 ms/);
  expect(svg).toMatch(/naive/);
  const saved = readFileSync("content/generated/suggested-answers.json", "utf8");
  expect(saved).not.toMatch(/99\.9|200 ms|uptime/);
});

test("every main project has a diagram; jobs have none", () => {
  const main = getProjects().filter((p) => !p.more);
  expect(main.filter((p) => !p.diagram).map((p) => p.slug)).toEqual([]);
  expect(new Set(main.map((p) => p.diagram!.figure)).size).toBe(main.length);
  expect(getJobs().filter((j) => j.diagram)).toEqual([]);
});

test("Capital One is an internship, not a project", () => {
  expect(getProjects().some((p) => /capital one/i.test(p.title) || p.slug.startsWith("capital-one"))).toBe(false);
});

test("Experience: ten jobs, then leadership and research; no hackathons; the Resume keeps the PDF's six", () => {
  const jobs = getJobs();
  expect(jobs.filter((j) => j.section === "work").map((j) => j.company)).toEqual(["Capital One", "College Contact", "Texas A&M Cybersecurity",
    "State Farm", "PowerSwim Academy", "Beats by Dre", "Capsher Technology", "AI Mastermind", "NSGlobe Techsolutions", "Mathnasium"]);
  expect(jobs.filter((j) => j.section === "leadership").map((j) => j.company)).toEqual(["Aggie Data Science Club", "Live Labs Research Team"]);
  expect(jobs.some((j) => /hack/i.test(j.company))).toBe(false);
  expect(jobs.find((j) => j.company === "Capital One")).toMatchObject({ start: "Jun 2026", end: "Aug 2026" });
  expect(jobs.find((j) => j.company === "College Contact")).toMatchObject({ start: "Dec 2025" });
  expect(jobs.filter((j) => j.resume).map((j) => j.company)).toEqual(["Capital One", "College Contact", "Texas A&M Cybersecurity", "State Farm", "Beats by Dre", "Capsher Technology"]);
});

test("details from LinkedIn: State Farm CTF, College Contact teamwork, PowerSwim revenue agrees with its project", () => {
  const job = (c: string) => getJobs().find((j) => j.company === c)!;
  expect(job("State Farm").bodyText).toMatch(/2nd place overall and best individual/);
  expect(job("College Contact").bodyText).toMatch(/startup/);
  expect(job("PowerSwim Academy").bodyText).toMatch(/\$1,500/);
  expect(getProjects().find((p) => p.slug === "powerswim")!.bodyText).toMatch(/\$1,500/);
  expect(getProjects().find((p) => p.slug === "powerswim")!.bodyText).not.toMatch(/thousands/);
});

test("about, classes, interests and facts are written", () => {
  expect(getNote("about").bodyText).toMatch(/Engineering Honors Program/);
  for (const n of ["about", "classes", "interests"] as const) expect(getNote(n).placeholder).toBe(false);
  expect(getNote("facts").placeholder).toBe(false);
  expect(getNote("facts").bodyText).toMatch(/Telugu[\s\S]*Spanish/);
  expect(getNote("facts").bodyText).toMatch(/AP Scholar with Distinction/);
  const classes = getNote("classes").bodyText;
  for (const c of ["Machine Learning", "Cloud Computing", "Cybersecurity Risk", "Operating Systems", "Discrete Math",
    "Computational Algorithms", "Data Structures and Algorithms", "Computer Organization and Architecture", "Computer Systems",
    "Software Programming", "Statistical Computing", "Principles of Data Science", "Linear Algebra", "Software Security"]) {
    expect(classes).toContain(c);
  }
  expect(getNote("interests").bodyText).toMatch(/manhwa[\s\S]*cooking[\s\S]*pickleball[\s\S]*projects[\s\S]*music/i);
});

test("experience entries carry no locations", () => {
  for (const j of getJobs()) expect(j.bodyText).not.toMatch(/Texas|Remote\.|Plano|College Station/);
});

test("American spelling: tire, not tyre", () => {
  const all = getAllDocuments().map((d) => `${d.title} ${d.href} ${d.text}`).join("\n");
  expect(all).not.toMatch(/tyre/i);
  expect(getProjects().find((p) => p.slug === "f1-tire-model")?.title).toMatch(/tire/);
});

test("club website links to aggiedatascience.org", () => {
  expect(getProjects().find((p) => p.slug === "aggie-data-science")?.links.map((l) => l.href)).toContain("https://aggiedatascience.org");
});

test("sidebar tagline uses the owner's own line", () => {
  expect(getNote("resume").tagline).toBe("Computer Science @ Texas A&M");
});

test("Criminality and the load balancer are full main-list projects", () => {
  for (const slug of ["criminality", "load-balancer"]) {
    const p = getProjects().find((x) => x.slug === slug)!;
    expect(p.more).toBe(false);
    expect(p.placeholder).toBe(false);
    expect(p.bodyText.length).toBeGreaterThan(400);
  }
});

test("AI Mastermind projects carry their dates", () => {
  const by = (s: string) => getProjects().find((p) => p.slug === s)!;
  for (const s of ["article-reader", "pdf-reader"]) {
    expect(by(s).date).toBe("2023–24");
    expect(by(s).bodyText).toMatch(/AI Mastermind/);
  }
  expect(by("voice-assistant").date).toBe("2022");
  expect(by("voice-assistant").bodyText).toMatch(/AI Mastermind/);
});

test("chat sources for 'more' projects point at the More projects section", () => {
  const doc = getAllDocuments().find((d) => d.id === "project:dr-strange-hands")!;
  expect(doc.href).toBe("/projects#dr-strange-hands");
});

test("Resume note carries contact links and a summary", () => {
  const r = getNote("resume");
  expect(r.summary).toBeTruthy();
  expect(r.links.map((l) => l.label)).toEqual(expect.arrayContaining(["GitHub", "LinkedIn", "Email"]));
});

test("Resume note carries the display name separately from the note's file name", () => {
  const r = getNote("resume");
  expect(r.name).toBe("resume");
  expect(r.fullName).toBe("Nishanth Gandhe");
});

test("structured Resume has education, skills, certifications, activities and the PDF's projects", () => {
  const r = getResume();
  expect(r.education[0]).toMatchObject({ school: "Texas A&M University", date: "May 2027" });
  expect(r.skills.map((s) => s.label)).toEqual(["Languages", "Frameworks", "Tools"]);
  expect(r.certifications.length).toBe(5);
  expect(r.activities[0].org).toBe("Aggie Data Science Club");
  expect(r.projects).toEqual(["clinical-nlp", "southwest-baggage", "cryptopipeline"]);
});

test("the chat's Resume document includes the structured Resume", () => {
  const doc = getAllDocuments().find((d) => d.id === "note:resume")!;
  expect(doc.text).toMatch(/Texas A&M University/);
  expect(doc.text).toMatch(/Languages: Java/);
  expect(doc.text).toMatch(/ISC² Introduction to Cybersecurity/);
  expect(doc.text).toMatch(/214-686-8162/);
});

test("the Resume matches the current PDF: GPA 3.96", () => {
  expect(getResume().education[0].details).toContain("GPA 3.96/4.0");
});

test("the UniSim capstone's Virtual Project Showcase win is on the project page and in the honors", () => {
  expect(getProjects().find((p) => p.slug === "unisim-mcp")?.bodyText).toMatch(/capstone[\s\S]*Honeywell[\s\S]*Virtual Project Showcase/);
  expect(getNote("facts").bodyText).toMatch(/Virtual Project Showcase/);
});

test("About has a short intro and four quick facts; interests, classes and honors read as lists", async () => {
  const { listItems, sectionList, groupedLists } = await import("@/lib/content/load");
  const about = getNote("about");
  expect(about.intro).toMatch(/^Howdy!/);
  expect(about.intro!.length).toBeLessThan(420);
  expect(about.facts.map((f) => f.label)).toEqual(["Based in", "Graduating", "Speaks", "Program"]);
  const honors = sectionList(getNote("facts").bodyMarkdown, "Honors");
  expect(honors).toHaveLength(5);
  expect(honors.some((h) => /Dean's Honor Roll/.test(h))).toBe(true);
  expect(listItems(getNote("interests").bodyMarkdown)).toHaveLength(5);
  expect(groupedLists(getNote("classes").bodyMarkdown)).toHaveLength(4);
});
