import fs from "node:fs";
import path from "node:path";
import { config } from "dotenv";

/**
 * Loads .env.local, then .env, for the local scripts. Not Node's process.loadEnvFile: in Node 22 an
 * empty `KEY=` line takes the next line as its value. Values already in the environment (e.g. Vercel's)
 * always win, and nothing is printed.
 */
export function loadLocalEnv(dir: string = process.cwd()): void {
  for (const name of [".env.local", ".env"]) {
    const file = path.join(dir, name);
    if (fs.existsSync(file)) config({ path: file, override: false, quiet: true });
  }
}
