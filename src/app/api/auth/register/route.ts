import { randomBytes } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { registrationSchema } from "@/lib/auth-inputs";
import {
  consumeAuthAttempt,
  hashPassword,
  hashToken,
  normalizeEmail,
  createOpaqueToken
} from "@/lib/auth";
import { assertEmailDeliveryConfigured, sendAccountEmail } from "@/lib/email";
import { authErrorResponse, hasSameOrigin, readJson } from "@/lib/http";

export async function POST(request: NextRequest) {
  if (!hasSameOrigin(request)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  const parsed = registrationSchema.safeParse(await readJson(request));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Check the registration details." }, { status: 400 });
  }

  const email = normalizeEmail(parsed.data.email);
  try {
    await consumeAuthAttempt(email);
    assertEmailDeliveryConfigured();

    const passwordHash = await hashPassword(parsed.data.password);
    const token = createOpaqueToken();
    const suffix = randomBytes(4).toString("hex");
    const baseSlug = parsed.data.institutionName
      .normalize("NFKD")
      .toLocaleLowerCase("en-US")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 48) || "institution";
    const now = new Date();
    const expiresAt = new Date(now.getTime() + 30 * 60 * 1000);

    const created = await prisma.$transaction(async (tx) => {
      const institution = await tx.institution.create({
        data: {
          name: parsed.data.institutionName,
          slug: `${baseSlug}-${suffix}`
        }
      });
      const user = await tx.user.create({
        data: {
          email,
          name: parsed.data.name,
          passwordHash
        }
      });
      await tx.membership.create({
        data: { userId: user.id, institutionId: institution.id, role: "OWNER" }
      });
      await tx.accountToken.create({
        data: {
          userId: user.id,
          tokenHash: hashToken(token),
          purpose: "EMAIL_VERIFICATION",
          expiresAt
        }
      });
      await tx.auditEvent.create({
        data: {
          institutionId: institution.id,
          actorUserId: user.id,
          action: "account.registration_started",
          entityType: "User",
          entityId: user.id
        }
      });
      return { userId: user.id };
    });

    try {
      await sendAccountEmail(email, "verify", token);
    } catch {
      return NextResponse.json(
        { error: "We could not send the verification email. Use the resend option after email service is available." },
        { status: 503 }
      );
    }

    return NextResponse.json(
      { message: "Check your email to verify your MIRFAD account." },
      { status: 202 }
    );
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      return NextResponse.json(
        { message: "If this address can be registered, a verification email will be sent." },
        { status: 202 }
      );
    }
    return authErrorResponse(error);
  }
}

function isUniqueConstraintError(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error &&
    (error as { code?: unknown }).code === "P2002";
}
