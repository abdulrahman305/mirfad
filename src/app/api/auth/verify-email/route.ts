import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { tokenSchema } from "@/lib/auth-inputs";
import { hashToken } from "@/lib/auth";
import { hasSameOrigin, readJson } from "@/lib/http";

export async function POST(request: NextRequest) {
  if (!hasSameOrigin(request)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }
  const parsed = tokenSchema.safeParse(await readJson(request));
  if (!parsed.success) {
    return NextResponse.json({ error: "This verification link is invalid or expired." }, { status: 400 });
  }

  const now = new Date();
  const result = await prisma.$transaction(async (tx) => {
    const accountToken = await tx.accountToken.findFirst({
      where: {
        tokenHash: hashToken(parsed.data.token),
        purpose: "EMAIL_VERIFICATION",
        usedAt: null,
        expiresAt: { gt: now }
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
      data: { emailVerifiedAt: now }
    });
    await tx.accountToken.updateMany({
      where: {
        userId: accountToken.userId,
        purpose: "EMAIL_VERIFICATION",
        usedAt: null
      },
      data: { usedAt: now }
    });
    return true;
  });

  if (!result) {
    return NextResponse.json({ error: "This verification link is invalid or expired." }, { status: 400 });
  }
  return NextResponse.json({ message: "Your email is verified. You can sign in now." });
}
