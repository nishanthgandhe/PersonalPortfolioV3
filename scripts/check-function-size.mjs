// After `next build` (also runs on every Vercel build): checks what each API function will carry.
// Locally everything loads from node_modules, so a file missing from a function's bundle only shows
// up in production as a 500. This turns that into a failed build instead.
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const onLinux = process.platform === "linux";
const problems = [];

function traced(route) {
  const trace = path.join(root, `.next/server/app/api/${route}/route.js.nft.json`);
  if (!fs.existsSync(trace)) {
    console.error(`check:size: ${trace} not found. Run \`npm run build\` first.`);
    process.exit(1);
  }
  const base = path.dirname(trace);
  const files = JSON.parse(fs.readFileSync(trace, "utf8")).files.map((f) => path.relative(root, path.resolve(base, f)));
  let bytes = fs.statSync(path.join(base, "route.js")).size;
  for (const f of files) {
    try {
      const st = fs.statSync(path.join(root, f));
      if (st.isFile()) bytes += st.size;
    } catch {}
  }
  return { files, mb: bytes / 1024 / 1024 };
}

const has = (files, re) => files.some((f) => re.test(f));

// --- /api/chat and /api/discord: the embedding model and everything transformers.js loads at startup.
// Every package transformers.js imports at the top of its Node build must be in the bundle, or the
// function crashes on load (sharp did, once).
const tjs = fs.readFileSync(path.join(root, "node_modules/@huggingface/transformers/dist/transformers.node.mjs"), "utf8");
const startupImports = new Set(
  [...tjs.matchAll(/^import\s+[^;]*?from\s+["']([^"'.][^"']*)["']/gm), ...tjs.matchAll(/requireFromHere\(["']([^"'.][^"']*)["']\)/g)]
    .map((m) => m[1])
    .filter((spec) => !spec.startsWith("node:") && !["fs", "path", "url", "stream", "stream/promises", "module", "crypto", "os"].includes(spec))
    .map((spec) => (spec.startsWith("@") ? spec.split("/").slice(0, 2).join("/") : spec.split("/")[0])),
);
const required = [
  /onnxruntime-node\/dist\/index\.js$/,
  /onnxruntime-node\/bin\/napi-v\d+\/linux\/x64\/onnxruntime_binding\.node$/,
  /onnxruntime-node\/bin\/napi-v\d+\/linux\/x64\/libonnxruntime\.so/,
  /\.models\/Xenova\/bge-small-en-v1\.5\/.*\.onnx$/,
  /\.models\/Xenova\/bge-small-en-v1\.5\/tokenizer\.json$/,
  // sharp's native parts are only installed on Linux, so they can only be checked there (Vercel builds on Linux).
  ...(onLinux ? [/@img\/sharp-linux-x64\//, /@img\/sharp-libvips-linux-x64\//] : []),
];

for (const route of ["chat", "discord"]) {
  const r = traced(route);
  const name = `/api/${route}`;
  console.log(`check:size: ${name} traces ${r.files.length} files, ${r.mb.toFixed(1)} MB`);
  if (r.mb > 200) problems.push(`${name} is ${r.mb.toFixed(1)} MB (budget 200 MB, Vercel's limit 250 MB)`);
  for (const pkg of startupImports) {
    if (!has(r.files, new RegExp(`node_modules/${pkg.replace("/", "\\/")}/package\\.json$`))) {
      problems.push(`${name}: transformers.js imports "${pkg}" at startup but it isn't traced`);
    }
  }
  for (const re of required) if (!has(r.files, re)) problems.push(`${name}: missing ${re}`);
  const gpu = r.files.filter((f) => /onnxruntime_providers_(cuda|tensorrt|shared)/.test(f));
  if (gpu.length) problems.push(`${name}: GPU runtime files traced (use onnxruntime-node-install=skip):\n    ${gpu.join("\n    ")}`);
  const foreign = r.files.filter((f) => /onnxruntime-node\/bin\/.*\/(darwin|win32|linux\/arm64)\//.test(f) || /@img\/sharp-(libvips-)?(darwin|win32|wasm32|linuxmusl|linux-arm)/.test(f));
  if (foreign.length) problems.push(`${name}: foreign-platform binaries traced:\n    ${foreign.slice(0, 5).join("\n    ")}`);
}

// --- /api/session and /api/keepalive never embed text, so they must not carry the model at all.
for (const route of ["session", "keepalive"]) {
  const r = traced(route);
  console.log(`check:size: /api/${route} traces ${r.files.length} files, ${r.mb.toFixed(1)} MB`);
  if (has(r.files, /@huggingface\/transformers\//)) problems.push(`/api/${route}: imports transformers.js (it never embeds; keep it out)`);
}

if (problems.length) {
  console.error(`check:size: FAILED\n  ${problems.join("\n  ")}`);
  process.exit(1);
}
console.log("check:size: ok");
