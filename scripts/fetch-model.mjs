// Downloads the embedding model into .models/ once. Runs before builds and tests; a no-op when present.
import fs from "node:fs";
import path from "node:path";
import { env, pipeline } from "@huggingface/transformers";

const MODEL = "Xenova/bge-small-en-v1.5";
const dir = path.join(process.cwd(), ".models");
if (fs.existsSync(path.join(dir, MODEL))) process.exit(0);

env.cacheDir = dir;
env.allowRemoteModels = true;
console.log(`models: downloading ${MODEL} …`);
await pipeline("feature-extraction", MODEL, { dtype: "q8", device: "cpu" });
console.log("models: ready");
