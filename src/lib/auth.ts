import "server-only";

import { createHash, createHmac, randomBytes, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { prisma } from "./prisma";
import type { InstitutionContext } from "./authorization";

const SESSION_LIFETIME_MS = 7 * 24 * 60 * 60 * 1000;
const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;
const RATE_LIMIT_MAX_ATTEMPTS = 10;
const RATE_LIMIT_RETENTION_MS = 30 * 24 * 60 * 60 * 1000;
let lastRateLimitCleanup = 0;

export class AuthRateLimitError extends Error {
  constructor() {
    super("Too many attempts. Try again in 15 minutes.");
    this.name = "AuthRateLimitError";
  }
}

export class AuthConfigurationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AuthConfigurationError";
  }
}

export function normalizeEmail(email: string): string {
  return email.trim().toLocaleLowerCase("en-US");
}

export function createOpaqueToken(): string {
  return randomBytes(32).toString("base64url");
}

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const derived = await derivePassword(password, salt);
  return `scrypt$${salt.toString("hex")}$${derived.toString("hex")}`;
}

export async function verifyPassword(password: string, storedHash: string): Promise<boolean> {
  const [algorithm, saltHex, expectedHex] = storedHash.split("$");
  if (
    algorithm !== "scrypt" ||
    !saltHex ||
    !expectedHex ||
    !/^[0-9a-f]{32}$/i.test(saltHex) ||
    !/^[0-9a-f]{128}$/i.test(expectedHex)
  ) {
    return false;
  }

  const expected = Buffer.from(expectedHex, "hex");
  const actual = await derivePassword(password, Buffer.from(saltHex, "hex"));
  return timingSafeEqual(actual, expected);
}

function derivePassword(password: string, salt: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scryptCallback(password, salt, 64, (error, derived) => {
      if (error) reject(error);
      else resolve(derived);
    });
  });
}

export async function consumeAuthAttempt(email: string): Promise<void> {
  const secret = process.env.AUTH_RATE_LIMIT_SECRET;
  if (!secret || secret.length < 32) {
    throw new AuthConfigurationError("AUTH_RATE_LIMIT_SECRET must contain at least 32 characters.");
  }

  const key = createHmac("sha256", secret)
    .update(normalizeEmail(email))
    .digest("hex");
  const now = new Date();
  const windowStart = new Date(now.getTime() - RATE_LIMIT_WINDOW_MS);

  if (Date.now() - lastRateLimitCleanup > 60 * 60 * 1000) {
    await prisma.authRateLimit.deleteMany({
      where: { windowStartedAt: { lt: new Date(now.getTime() - RATE_LIMIT_RETENTION_MS) } }
    });
    lastRateLimitCleanup = Date.now();
  }

  for (let retry = 0; retry < 3; retry += 1) {
    try {
      const allowed = await prisma.$transaction(async (tx) => {
        const current = await tx.authRateLimit.findUnique({ where: { key } });
        if (current && current.windowStartedAt > windowStart) {
          if (current.attempts >= RATE_LIMIT_MAX_ATTEMPTS) return false;
          await tx.authRateLimit.update({
            where: { key },
            data: { attempts: { increment: 1 } }
          });
        } else {
          await tx.authRateLimit.upsert({
            where: { key },
            create: { key, windowStartedAt: now, attempts: 1 },
            update: { windowStartedAt: now, attempts: 1 }
          });
        }
        return true;
      }, { isolationLevel: "Serializable" });

      if (!allowed) throw new AuthRateLimitError();
      return;
    } catch (error) {
      if (error instanceof AuthRateLimitError) throw error;
      if (retry === 2 || !isTransactionConflict(error)) throw error;
    }
  }
}

function isTransactionConflict(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error &&
    ["P2002", "P2034"].includes(String((error as { code: unknown }).code));
}

export async function createUserSession(userId: string) {
  const token = createOpaqueToken();
  const expiresAt = new Date(Date.now() + SESSION_LIFETIME_MS);
  const now = new Date();

  await prisma.$transaction(async (tx) => {
    await tx.userSession.deleteMany({
      where: { userId, OR: [{ expiresAt: { lt: now } }, { revokedAt: { not: null } }] }
    });
    await tx.userSession.create({
      data: { userId, tokenHash: hashToken(token), expiresAt }
    });
  });

  return { token, expiresAt };
}

export async function revokeSession(token: string): Promise<void> {
  await prisma.userSession.updateMany({
    where: { tokenHash: hashToken(token), revokedAt: null },
    data: { revokedAt: new Date() }
  });
}

export async function getAuthenticatedInstitutionContext(
  institutionId: string
): Promise<InstitutionContext | null> {
  if (!institutionId) return null;
  const cookieStore = await cookies();
  const token = cookieStore.get(sessionCookieName())?.value;
  if (!token) return null;

  const session = await prisma.userSession.findUnique({
    where: { tokenHash: hashToken(token) },
    select: {
      userId: true,
      expiresAt: true,
      revokedAt: true,
      user: {
        select: {
          emailVerifiedAt: true,
          memberships: {
            where: { institutionId },
            select: { institutionId: true, role: true }
          }
        }
      }
    }
  });

  const membership = session?.user.memberships[0];
  if (
    !session ||
    session.revokedAt ||
    session.expiresAt <= new Date() ||
    !session.user.emailVerifiedAt ||
    !membership
  ) {
    return null;
  }

  return {
    userId: session.userId,
    institutionId: membership.institutionId,
    role: membership.role
  };
}

export function sessionCookieName(): string {
  return process.env.NODE_ENV === "production"
    ? "__Host-mirfad_session"
    : "mirfad_session";
}

export function sessionCookieOptions(expiresAt: Date) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    expires: expiresAt,
    maxAge: Math.max(0, Math.floor((expiresAt.getTime() - Date.now()) / 1000))
  };
}
