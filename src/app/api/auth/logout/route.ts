import { NextResponse, type NextRequest } from "next/server";
import {
  revokeSession,
  sessionCookieName,
  sessionCookieOptions
} from "@/lib/auth";
import { hasSameOrigin } from "@/lib/http";

export async function POST(request: NextRequest) {
  if (!hasSameOrigin(request)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  const cookieName = sessionCookieName();
  const bearerToken = /^Bearer ([A-Za-z0-9_-]{43})$/.exec(
    request.headers.get("authorization") ?? ""
  )?.[1];
  const token = bearerToken ?? request.cookies.get(cookieName)?.value;
  if (token) await revokeSession(token);

  const response = NextResponse.json({ message: "Signed out." });
  response.cookies.set(cookieName, "", {
    ...sessionCookieOptions(new Date(0)),
    maxAge: 0
  });
  return response;
}
