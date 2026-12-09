// @vitest-environment node
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, expect, test } from "vitest";
import { loadLocalEnv } from "@/lib/server/load-env";

const names = ["LE_EMPTY", "LE_NEXT", "LE_PRESET"];
afterEach(() => { for (const n of names) delete process.env[n]; });

test("an empty line doesn't swallow the next one (Node's loadEnvFile does)", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "le-"));
  fs.writeFileSync(path.join(dir, ".env.local"), "LE_EMPTY=\nLE_NEXT=value-2\n");
  loadLocalEnv(dir);
  expect(process.env.LE_EMPTY ?? "").toBe("");
  expect(process.env.LE_NEXT).toBe("value-2");
});

test("values already in the environment (Vercel's) win over the file", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "le-"));
  fs.writeFileSync(path.join(dir, ".env.local"), "LE_PRESET=from-file\n");
  process.env.LE_PRESET = "from-vercel";
  loadLocalEnv(dir);
  expect(process.env.LE_PRESET).toBe("from-vercel");
});
