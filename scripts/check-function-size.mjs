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
// What the embedding model needs at runtime on Vercel (Linux x64). Tracing misses these unless
// next.config.ts lists them, so a build without them would only fail in production.
const required = [
  /onnxruntime-node\/dist\/index\.js$/,
  /onnxruntime-node\/bin\/napi-v\d+\/linux\/x64\/onnxruntime_binding\.node$/,
  /onnxruntime-node\/bin\/napi-v\d+\/linux\/x64\/libonnxruntime\.so/,
  /onnxruntime-common\/package\.json$/,
  /\.models\/Xenova\/bge-small-en-v1\.5\/.*\.onnx$/,
  /\.models\/Xenova\/bge-small-en-v1\.5\/tokenizer\.json$/,
];
const missing = required.filter((re) => !files.some((f) => re.test(f)));
// GPU libraries the Linux installer downloads by default (.npmrc skips them); hundreds of MB, never used here.
const gpu = files.filter((f) => /onnxruntime_providers_(cuda|tensorrt|shared)/.test(f));
if (gpu.length) console.error(`check:size: GPU runtime files traced (use onnxruntime-node-install=skip):\n  ${gpu.join("\n  ")}`);
if (missing.length) console.error(`check:size: missing runtime files:\n  ${missing.map(String).join("\n  ")}`);
const mb = bytes / 1024 / 1024;
console.log(`check:size: /api/chat traces ${files.length} files, ${mb.toFixed(1)} MB`);
if (foreign.length) console.error(`check:size: foreign-platform files traced:\n  ${foreign.slice(0, 5).join("\n  ")}`);
if (mb > 200 || foreign.length || missing.length || gpu.length) process.exit(1);
