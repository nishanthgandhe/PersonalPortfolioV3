import { createPublicKey, verify } from "node:crypto";

// Ed25519 raw public keys become KeyObjects through this fixed SPKI DER prefix.
const SPKI_PREFIX = Buffer.from("302a300506032b6570032100", "hex");
const HEX = /^[0-9a-f]+$/i;

/** Discord signs `timestamp + rawBody` with the application's Ed25519 key. Never throws. */
export function verifyDiscordRequest(rawBody: string, signature: string | null, timestamp: string | null, publicKeyHex: string): boolean {
  try {
    if (!signature || !timestamp || !HEX.test(signature) || signature.length !== 128) return false;
    if (!HEX.test(publicKeyHex) || publicKeyHex.length !== 64) return false;
    const key = createPublicKey({ key: Buffer.concat([SPKI_PREFIX, Buffer.from(publicKeyHex, "hex")]), format: "der", type: "spki" });
    return verify(null, Buffer.from(timestamp + rawBody), key, Buffer.from(signature, "hex"));
  } catch {
    return false;
  }
}
