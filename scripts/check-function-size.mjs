// After `next build`: the chat function must stay well under Vercel's 250 MB limit and carry no
// native binaries for platforms Vercel doesn't run.
import fs from "node:fs";
import path from "node:path";

const trace = path.join(process.cwd(), ".next/server/app/api/chat/route.js.nft.json");
if (!fs.existsSync(trace)) {
  console.error(`check:size: ${trace} not found. Run \`npm run build\` first.`);
  process.exit(1);
}
const base = path.dirname(trace);
const { files } = JSON.parse(fs.readFileSync(trace, "utf8"));
let bytes = fs.statSync(path.join(base, "route.js")).size;
const foreign = [];
for (const f of files) {
  const full = path.resolve(base, f);
  if (/\/(darwin|win32)\//.test(full)) foreign.push(f);
  try {
    const st = fs.statSync(full);
    if (st.isFile()) bytes += st.size;
  } catch {}
}
const mb = bytes / 1024 / 1024;
console.log(`check:size: /api/chat traces ${files.length} files, ${mb.toFixed(1)} MB`);
if (foreign.length) console.error(`check:size: foreign-platform files traced:\n  ${foreign.slice(0, 5).join("\n  ")}`);
if (mb > 200 || foreign.length) process.exit(1);
