// @vitest-environment node
import fs from "node:fs";
import path from "node:path";
import { expect, test } from "vitest";

function cssFiles(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? cssFiles(p) : p.endsWith(".css") ? [p] : [];
  });
}

test("colors live only in tokens.css", () => {
  const offenders: string[] = [];
  for (const f of cssFiles(path.resolve("src"))) {
    if (f.endsWith(path.join("styles", "tokens.css"))) continue;
    const css = fs.readFileSync(f, "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    for (const re of [/#[0-9a-fA-F]{3,8}\b/g, /rgba?\(\s*244,\s*246,\s*251/g, /rgba?\(\s*\d+,\s*\d+,\s*\d+\s*\)/g]) {
      for (const m of css.match(re) ?? []) offenders.push(`${path.relative(process.cwd(), f)}: ${m}`);
    }
  }
  expect(offenders).toEqual([]);
});
