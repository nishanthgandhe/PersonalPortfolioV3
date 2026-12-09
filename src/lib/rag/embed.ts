import path from "node:path";
import { env, pipeline, type FeatureExtractionPipeline } from "@huggingface/transformers";

export const EMBED_MODEL = "Xenova/bge-small-en-v1.5";
export const EMBED_DIMS = 384;
/** bge models expect this instruction in front of queries (not passages). */
export const QUERY_PREFIX = "Represent this sentence for searching relevant passages: ";
export const MODEL_DIR = path.join(process.cwd(), ".models");

// The model ships with the function (see next.config.ts); never fetch it at request time.
env.cacheDir = MODEL_DIR;
env.allowRemoteModels = false;
env.allowLocalModels = true;

let loading: Promise<FeatureExtractionPipeline> | null = null;

/** The single loader. An object so tests can observe how often it runs. */
export const embedInternals = {
  load(): Promise<FeatureExtractionPipeline> {
    return pipeline("feature-extraction", EMBED_MODEL, { dtype: "q8", device: "cpu" }) as Promise<FeatureExtractionPipeline>;
  },
};

function getPipeline(): Promise<FeatureExtractionPipeline> {
  // Concurrent first requests share one load; a failed load is forgotten so the next request retries.
  loading ??= embedInternals.load().catch((e) => {
    loading = null;
    throw e;
  });
  return loading;
}

async function embed(texts: string[]): Promise<number[][]> {
  const extractor = await getPipeline();
  const out: number[][] = [];
  for (let i = 0; i < texts.length; i += 32) {
    const batch = await extractor(texts.slice(i, i + 32), { pooling: "cls", normalize: true });
    out.push(...(batch.tolist() as number[][]));
  }
  return out;
}

export async function embedQuery(text: string): Promise<number[]> {
  const [v] = await embed([QUERY_PREFIX + text]);
  return v;
}

export function embedPassages(texts: string[]): Promise<number[][]> {
  return texts.length ? embed(texts) : Promise.resolve([]);
}

export function __resetEmbedderForTests() {
  loading = null;
}
