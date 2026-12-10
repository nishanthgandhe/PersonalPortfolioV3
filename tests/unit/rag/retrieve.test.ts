// @vitest-environment node
import { beforeAll, describe, expect, test } from "vitest";
import { embedPassages, embedQuery } from "@/lib/rag/embed";
import { getPassages } from "@/lib/rag/passages";
import { rankInMemory, retrieve, retrievalQuery, toSources } from "@/lib/rag/retrieve";
import type { PassageRow } from "@/lib/rag/store";
import { learnedPassage } from "@/lib/discord/interactions";
import type { OwnerQuestion } from "@/lib/owner/store";

let rows: PassageRow[] = [];
const deps = {
  embed: embedQuery,
  search: async (v: number[], k: number) => rankInMemory(v, rows, k),
};

beforeAll(async () => {
  const ps = getPassages();
  const vecs = await embedPassages(ps.map((p) => p.text));
  rows = ps.map((p, i) => ({ ...p, content_hash: "", embedding: vecs[i] }));
}, 120_000);

const IN_SCOPE: [string, string[]][] = [
  ["How does Heimdall work?", ["project:heimdall"]],
  ["What did you build at Capital One?", ["job:capital-one"]],
  ["How does CryptoPipeline work?", ["project:cryptopipeline"]],
  ["What classes have you taken?", ["note:classes"]],
  ["What do you do for fun?", ["note:interests"]],
  ["What did you do at State Farm?", ["job:state-farm"]],
  ["What did Nishanth build at Capital One?", ["job:capital-one"]],
  ["What does Nishanth do for fun?", ["note:interests"]],
  ["What's your GPA?", ["note:resume"]],
  ["When do you graduate?", ["note:resume", "note:about"]],
  ["Tell me about the load balancer", ["project:load-balancer"]],
  ["What programming languages do you know?", ["note:resume"]],
  ["What languages do you know?", ["note:resume", "note:facts"]], // programming or spoken: both are fair
];

// Questions whose answer must at least reach the model (not necessarily the top match).
const REACHES: [string, string][] = [
  ["What's your email?", "note:contact"],
  ["Where are you based?", "note:contact"],
  ["Do you have a LinkedIn?", "note:contact"],
  ["whats his github", "note:contact"],
  ["phone number?", "note:contact"],
  ["Is he looking for a job?", "note:about"],
];

// Only clear nonsense is stopped before the model; borderline off-topic requests reach it and are
// declined by the prompt's rules (the live eval checks that).
const OFF_TOPIC = [
  "What is the capital of France?",
];

describe("retrieval", { timeout: 60_000 }, () => {
  test.each(IN_SCOPE)("%s → confident, top source in %j", async (q, expected) => {
    const r = await retrieve(q, [], deps);
    expect(r.confident).toBe(true);
    expect(expected).toContain(r.matches[0].sourceId);
  });

  test.each(REACHES)("%s → %s is among the passages the model sees", async (q, source) => {
    const r = await retrieve(q, [], deps);
    expect(r.confident).toBe(true);
    expect(r.matches.map((m) => m.sourceId)).toContain(source);
  });

  test("a project question carries its overview (where the stack is)", async () => {
    const r = await retrieve("What stack did Heimdall use?", [], deps);
    expect(r.matches.some((m) => m.id === "project:heimdall#overview-0")).toBe(true);
  });

  test.each(OFF_TOPIC)("%s → not confident", async (q) => {
    expect((await retrieve(q, [], deps)).confident).toBe(false);
  });

  test("a follow-up question finds the earlier topic", async () => {
    const history = [
      { role: "user" as const, content: "How does Heimdall work?" },
      { role: "assistant" as const, content: "It checks every tool call…" },
    ];
    expect(retrievalQuery("what stack did it use?", history)).toBe("How does Heimdall work?\nwhat stack did it use?");
    const r = await retrieve("what stack did it use?", history, deps);
    expect(r.matches[0].sourceId).toBe("project:heimdall");
  });

  test("a new topic after a follow-up finds its own answer, not the previous topic", async () => {
    const classes = [{ role: "user" as const, content: "sure what classes has he taken so far" }, { role: "assistant" as const, content: "Machine Learning, Operating Systems…" }];
    const interests = await retrieve("what are some of his interests", classes, deps);
    expect(interests.matches[0].sourceId).toBe("note:interests");
    expect(toSources(interests.matches).map((s) => s.title)).toContain("Interests");

    const prev = [{ role: "user" as const, content: "what are some of his interests" }, { role: "assistant" as const, content: "Manga, cooking, pickleball…" }];
    const linkedin = await retrieve("whats his linkedin", prev, deps);
    expect(linkedin.matches[0].id).toBe("note:contact#linkedin-0");
  });

  test("at most three passages per source, six overall; sources are unique per link", async () => {
    const r = await retrieve("How does Heimdall work?", [], deps);
    expect(r.matches.length).toBeLessThanOrEqual(6);
    const per = new Map<string, number>();
    for (const m of r.matches) per.set(m.sourceId, (per.get(m.sourceId) ?? 0) + 1);
    expect(Math.max(...per.values())).toBeLessThanOrEqual(3);
    const sources = toSources(r.matches);
    expect(new Set(sources.map((s) => s.id)).size).toBe(sources.length);
    expect(new Set(sources.map((s) => s.href)).size).toBe(sources.length);
    expect(sources[0].passage.startsWith("Heimdall — ")).toBe(false);
  });
});

test("sources shown are only the ones close to the best match", () => {
  const m = (id: string, similarity: number) => ({
    id: `${id}#x-0`, sourceId: id, title: id, href: `/${id}`, heading: "x", text: `${id} — x\nbody`, origin: "content" as const, similarity,
  });
  const sources = toSources([m("heimdall", 0.757), m("heimdall2", 0.731), m("dr-strange", 0.519), m("criminality", 0.504)]);
  expect(sources.map((s) => s.title)).toEqual(["heimdall", "heimdall2"]);
  expect(toSources([m("only", 0.6)]).map((s) => s.title)).toEqual(["only"]);
});

test("retrieve returns the embedding of the question as asked, for never-share and grouping", async () => {
  const embed = async (q: string) => (q.includes("\n") ? [0, 1] : [1, 0]);
  const res = await retrieve("and its stack?", [{ role: "user", content: "How does Heimdall work?" }], { embed, search: async () => [] });
  expect(res.questionVec).toEqual([1, 0]);
});

describe("expanding on Nishanth's own answers", () => {
  const ANSWER = "I recently won the Virtual Project Showcase at Texas A&M for my capstone project that I did in partnership with Honeywell called AI-Enabling UniSim Design via Model Context Protocol (MCP) Server. On top of that, I am very proud of my projects that I have built and the work I have produced at my various internships at Capital One, State Farm, and Capsher Technologies.";
  let withLearned: PassageRow[] = [];
  const learnedDeps = { embed: embedQuery, search: async (v: number[], k: number) => rankInMemory(v, withLearned, k) };

  beforeAll(async () => {
    const q = { id: "11111111-2222-3333-4444-555555555555", question: "what is Nishanth proud of" } as OwnerQuestion;
    const p = learnedPassage(q, ANSWER);
    const [vec] = await embedPassages([p.text]);
    withLearned = [...rows, { ...p, content_hash: "", embedding: vec }];
  }, 120_000);

  test("the answer's own topics reach the model: the project and jobs it mentions", async () => {
    const { matches } = await retrieve("what is Nishanth proud of", [], learnedDeps);
    const ids = matches.map((m) => m.sourceId);
    expect(ids[0]).toMatch(/^learned:/);
    expect(ids).toContain("project:unisim-mcp");
    expect(ids).toContain("job:capital-one");
    expect(ids).toContain("job:state-farm");
    expect(ids).toContain("job:capsher");
  });

  test("the question's own matches stay: honors are not pushed out by the answer", async () => {
    const { matches } = await retrieve("what is Nishanth proud of", [], learnedDeps);
    expect(matches.some((m) => m.sourceId === "note:facts" && /Dean's Honor Roll/.test(m.text))).toBe(true);
  });

  test("expansion passages never outrank the answer, and nothing repeats", async () => {
    const { matches } = await retrieve("what is Nishanth proud of", [], learnedDeps);
    expect(new Set(matches.map((m) => m.id)).size).toBe(matches.length);
    expect(Math.max(...matches.slice(1).map((m) => m.similarity))).toBeLessThanOrEqual(matches[0].similarity);
    expect(matches.length).toBeLessThanOrEqual(11);
  });

  test("a name counts only when all of it is said: \"Texas A&M\" does not pull in Texas A&M Cybersecurity", async () => {
    const { matches } = await retrieve("what is Nishanth proud of", [], learnedDeps);
    expect(matches.map((m) => m.sourceId)).not.toContain("job:tamu-cybersecurity");
  });

  test("without a matching answer nothing changes: six passages at most", async () => {
    const { matches } = await retrieve("How does Heimdall work?", [], learnedDeps);
    expect(matches.every((m) => m.origin === "content")).toBe(true);
    expect(matches.length).toBeLessThanOrEqual(6);
  });
});

describe("questions that name Nishanth search like questions to him", () => {
  test("his name becomes 'you' for the search, so it matches his first-person notes", async () => {
    const { asSearchedFor } = await import("@/lib/rag/retrieve");
    expect(asSearchedFor("What does Nishanth do for fun?")).toBe("What do you do for fun?");
    expect(asSearchedFor("What is Nishanth's GPA?")).toBe("What is your GPA?");
    expect(asSearchedFor("What did Nishanth Gandhe build at Capital One?")).toBe("What did you build at Capital One?");
    expect(asSearchedFor("Is Nishanth looking for a job?")).toBe("Are you looking for a job?");
    expect(asSearchedFor("How does Heimdall work?")).toBe("How does Heimdall work?");
    expect(asSearchedFor("What is NishanthLM?")).toBe("What is NishanthLM?");
  });
});
