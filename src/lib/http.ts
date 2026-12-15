import { NextResponse } from "next/server";
import {
  AuthConfigurationError,
  AuthRateLimitError
} from "./auth";

export function hasSameOrigin(request: Request): boolean {
  const authorization = request.headers.get("authorization") ?? "";
  if (/^Bearer [A-Za-z0-9_-]{43}$/.test(authorization)) return true;

  const origin = request.headers.get("origin");
  const host = new URL(request.url).host;
  if (!origin) return request.headers.get("x-mirfad-client") === "native";
  if (!host) return false;

  try {
    return new URL(origin).host.toLowerCase() === host.toLowerCase();
  } catch {
    return false;
  }
}

export async function readJson(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    return null;
  }
}

export function authErrorResponse(error: unknown): NextResponse {
  if (error instanceof AuthRateLimitError) {
    return NextResponse.json({ error: error.message }, { status: 429 });
  }
  if (error instanceof AuthConfigurationError) {
    return NextResponse.json(
      { error: "Account services are not configured yet." },
      { status: 503 }
    );
  }
  return NextResponse.json(
    { error: "The request could not be completed." },
    { status: 500 }
  );
}

export function serviceErrorResponse(error: unknown): NextResponse {
  if (error instanceof Error && error.message.startsWith("Forbidden:")) {
    return NextResponse.json({ error: "You do not have permission for this action." }, { status: 403 });
  }
  if (error instanceof Error && error.name.endsWith("ValidationError")) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
  return NextResponse.json({ error: "The request could not be completed." }, { status: 500 });
}
