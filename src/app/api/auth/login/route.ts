import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { loginSchema } from "@/lib/auth-inputs";
import {
  consumeAuthAttempt,
  createUserSession,
  normalizeEmail,
  sessionCookieName,
  sessionCookieOptions,
  verifyPassword
} from "@/lib/auth";
import { authErrorResponse, hasSameOrigin, readJson } from "@/lib/http";

const DUMMY_PASSWORD_HASH =
  "scrypt$00000000000000000000000000000000$" + "0".repeat(128);

export async function POST(request: NextRequest) {
  const parsed = loginSchema.safeParse(await readJson(request));
  if (!parsed.success) {
    return NextResponse.json({ error: "Enter a valid email and password." }, { status: 400 });
  }

  const nativeClient = parsed.data.client === "native";
  if (!nativeClient && !hasSameOrigin(request)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  try {
    const email = normalizeEmail(parsed.data.email);
    await consumeAuthAttempt(email);

    const user = await prisma.user.findUnique({
      where: { email },
      select: {
        id: true,
        email: true,
        name: true,
        passwordHash: true,
        emailVerifiedAt: true,
        memberships: {
          select: {
            institutionId: true,
            role: true,
            institution: { select: { id: true, name: true, slug: true } }
          }
        }
      }
    });

    const passwordIsValid = await verifyPassword(
      parsed.data.password,
      user?.passwordHash ?? DUMMY_PASSWORD_HASH
    );

    if (!user || !passwordIsValid || !user.emailVerifiedAt || user.memberships.length === 0) {
      return NextResponse.json(
        { error: "Email, password, or account verification is invalid." },
        { status: 401 }
      );
    }

    const membership = parsed.data.institutionId
      ? user.memberships.find((item) => item.institutionId === parsed.data.institutionId)
      : user.memberships.length === 1 ? user.memberships[0] : undefined;

    if (!membership && !parsed.data.institutionId && user.memberships.length > 1) {
      return NextResponse.json({
        selectInstitution: true,
        institutions: user.memberships.map(({ role, institution }) => ({ ...institution, role }))
      }, { status: 409 });
    }
    if (!membership) {
      return NextResponse.json(
        { error: "Email, password, or account verification is invalid." },
        { status: 401 }
      );
    }

    const session = await createUserSession(user.id);
    const identity = {
      user: { id: user.id, email: user.email, name: user.name },
      institution: { ...membership.institution, role: membership.role }
    };

    if (nativeClient) {
      return NextResponse.json({
        ...identity,
        accessToken: session.token,
        tokenType: "Bearer",
        expiresAt: session.expiresAt.toISOString()
      });
    }

    const response = NextResponse.json(identity);
    response.cookies.set(
      sessionCookieName(),
      session.token,
      sessionCookieOptions(session.expiresAt)
    );
    return response;
  } catch (error) {
    return authErrorResponse(error);
  }
}
