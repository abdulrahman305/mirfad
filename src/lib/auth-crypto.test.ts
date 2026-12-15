import { describe, expect, it } from "vitest";
import {
  createOpaqueToken,
  hashPassword,
  hashToken,
  normalizeEmail,
  verifyPassword
} from "./auth-crypto";

describe("account cryptography", () => {
  it("normalizes email consistently", () => {
    expect(normalizeEmail("  PERSON@Example.COM ")).toBe("person@example.com");
  });

  it("creates opaque URL-safe tokens and stores only a digest", () => {
    const token = createOpaqueToken();
    expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(hashToken(token)).toMatch(/^[0-9a-f]{64}$/);
    expect(hashToken(token)).not.toBe(token);
  });

  it("verifies scrypt password hashes without accepting a wrong password", async () => {
    const stored = await hashPassword("a-long-test-password");
    expect(stored).toMatch(/^scrypt\$[0-9a-f]{32}\$[0-9a-f]{128}$/);
    await expect(verifyPassword("a-long-test-password", stored)).resolves.toBe(true);
    await expect(verifyPassword("another-password", stored)).resolves.toBe(false);
  });

  it("rejects malformed password hashes", async () => {
    await expect(verifyPassword("password", "not-a-valid-hash")).resolves.toBe(false);
  });
});
