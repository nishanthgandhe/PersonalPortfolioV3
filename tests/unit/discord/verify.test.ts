// @vitest-environment node
import { generateKeyPairSync, sign } from "node:crypto";
import { expect, test } from "vitest";
import { verifyDiscordRequest } from "@/lib/discord/verify";

const { publicKey, privateKey } = generateKeyPairSync("ed25519");
const pubHex = publicKey.export({ format: "der", type: "spki" }).subarray(-32).toString("hex");
const other = generateKeyPairSync("ed25519").publicKey.export({ format: "der", type: "spki" }).subarray(-32).toString("hex");
const body = '{"type":1}';
const ts = "1796800000";
const sig = sign(null, Buffer.from(ts + body), privateKey).toString("hex");

test("a correctly signed request verifies", () => {
  expect(verifyDiscordRequest(body, sig, ts, pubHex)).toBe(true);
});

test.each([
  ["tampered body", '{"type":2}', sig, ts, pubHex],
  ["tampered timestamp", body, sig, "1796800001", pubHex],
  ["wrong key", body, sig, ts, other],
  ["missing signature", body, null, ts, pubHex],
  ["missing timestamp", body, sig, null, pubHex],
  ["non-hex signature", body, "zz".repeat(64), ts, pubHex],
  ["short key", body, sig, ts, "abcd"],
] as const)("%s is rejected", (_name, b, s, t, k) => {
  expect(verifyDiscordRequest(b, s, t, k)).toBe(false);
});
