// @vitest-environment node
import { expect, test } from "vitest";
import { issueSession, SESSION_TTL_MS, verifySession } from "@/lib/guard/session";

const SECRET = "test-secret";

test("a fresh token verifies and carries a session id", () => {
  const { token, expiresAt } = issueSession(SECRET, 1_000);
  expect(expiresAt).toBe(1_000 + SESSION_TTL_MS);
  expect(verifySession(token, SECRET, 2_000)?.sid).toMatch(/^[A-Za-z0-9_-]{16,}$/);
});

test("tampered, expired, wrongly signed or garbage tokens are rejected", () => {
  const { token } = issueSession(SECRET, 1_000);
  const flipped = token.slice(0, 5) + (token[5] === "A" ? "B" : "A") + token.slice(6);
  expect(verifySession(flipped, SECRET, 2_000)).toBeNull();
  expect(verifySession(token, SECRET, 1_000 + SESSION_TTL_MS + 1)).toBeNull();
  expect(verifySession(token, "other-secret", 2_000)).toBeNull();
  expect(verifySession("not.a.token", SECRET, 2_000)).toBeNull();
  expect(verifySession("", SECRET, 2_000)).toBeNull();
  expect(verifySession(undefined, SECRET, 2_000)).toBeNull();
});
