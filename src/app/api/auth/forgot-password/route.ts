import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { emailSchema } from "@/lib/auth-inputs";
import {
  consumeAuthAttempt,
  createOpaqueToken,
  hashToken,
  normalizeEmail
} from "@/lib/auth";
import { assertEmailDeliveryConfigured, sendAccountEmail } from "@/lib/email";
import { authErrorResponse, hasSameOrigin, readJson } from "@/lib/http";

const genericResponse = () => NextResponse.json(
  { message: "If the account is eligible, password reset instructions will be sent." },
  { status: 202 }
);

export async function POST(request: NextRequest) {
  if (!hasSameOrigin(request)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }
  const parsed = emailSchema.safeParse(await readJson(request));
  if (!parsed.success) {
    return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
  }

  try {
    const email = normalizeEmail(parsed.data.email);
    await consumeAuthAttempt(`password-reset:${email}`);
    assertEmailDeliveryConfigured();
    const user = await prisma.user.findUnique({
      where: { email },
      select: { id: true, emailVerifiedAt: true }
    });
    if (!user || !user.emailVerifiedAt) return genericResponse();

    const token = createOpaqueToken();
    const now = new Date();
    await prisma.$transaction(async (tx) => {
      await tx.accountToken.updateMany({
        where: { userId: user.id, purpose: "PASSWORD_RESET", usedAt: null },
        data: { usedAt: now }
      });
      await tx.accountToken.create({
        data: {
          userId: user.id,
          tokenHash: hashToken(token),
          purpose: "PASSWORD_RESET",
          expiresAt: new Date(now.getTime() + 30 * 60 * 1000)
        }
      });
    });

    try {
      await sendAccountEmail(email, "reset", token);
    } catch {
      // Keep the response identical so this endpoint does not reveal account existence.
    }
    return genericResponse();
  } catch (error) {
    return authErrorResponse(error);
  }
}
