import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { passwordResetSchema } from "@/lib/auth-inputs";
import {
  consumeAuthAttempt,
  hashPassword,
  hashToken
} from "@/lib/auth";
import { authErrorResponse, hasSameOrigin, readJson } from "@/lib/http";

export async function POST(request: NextRequest) {
  if (!hasSameOrigin(request)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }
  const parsed = passwordResetSchema.safeParse(await readJson(request));
  if (!parsed.success) {
    return NextResponse.json({ error: "The reset link or new password is invalid." }, { status: 400 });
  }

  try {
    await consumeAuthAttempt(`reset-token:${parsed.data.token}`);
    const tokenHash = hashToken(parsed.data.token);
    const now = new Date();
    const passwordHash = await hashPassword(parsed.data.password);

    const changed = await prisma.$transaction(async (tx) => {
      const accountToken = await tx.accountToken.findFirst({
        where: {
          tokenHash,
          purpose: "PASSWORD_RESET",
          usedAt: null,
          expiresAt: { gt: now },
          user: { is: { emailVerifiedAt: { not: null } } }
        },
        select: { id: true, userId: true }
      });
      if (!accountToken) return false;

      const consumed = await tx.accountToken.updateMany({
        where: { id: accountToken.id, usedAt: null, expiresAt: { gt: now } },
        data: { usedAt: now }
      });
      if (consumed.count !== 1) return false;

      await tx.user.update({
        where: { id: accountToken.userId },
        data: { passwordHash }
      });
      await tx.userSession.updateMany({
        where: { userId: accountToken.userId, revokedAt: null },
        data: { revokedAt: now }
      });
      await tx.accountToken.updateMany({
        where: { userId: accountToken.userId, usedAt: null },
        data: { usedAt: now }
      });

      const memberships = await tx.membership.findMany({
        where: { userId: accountToken.userId },
        select: { institutionId: true }
      });
      if (memberships.length > 0) {
        await tx.auditEvent.createMany({
          data: memberships.map(({ institutionId }) => ({
            institutionId,
            actorUserId: accountToken.userId,
            action: "account.password_reset",
            entityType: "User",
            entityId: accountToken.userId
          }))
        });
      }
      return true;
    }, { isolationLevel: "Serializable" });

    if (!changed) {
      return NextResponse.json({ error: "The reset link is invalid or expired." }, { status: 400 });
    }
    return NextResponse.json({ message: "Password updated. Sign in with your new password." });
  } catch (error) {
    return authErrorResponse(error);
  }
}
