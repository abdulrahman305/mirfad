import { NextResponse, type NextRequest } from "next/server";
import { getAuthenticatedInstitutionContext } from "@/lib/auth";
import { listNotifications, markNotificationRead } from "@/lib/communications";
import { hasSameOrigin, readJson, serviceErrorResponse } from "@/lib/http";

export const runtime = "nodejs";

export async function GET(_request: NextRequest, { params }: { params: Promise<{ institutionId: string }> }) {
  const { institutionId } = await params;
  const context = await getAuthenticatedInstitutionContext(institutionId);
  if (!context) return NextResponse.json({ error: "Sign in with access to this institution." }, { status: 401 });
  try {
    return NextResponse.json(await listNotifications(context));
  } catch (error) {
    return serviceErrorResponse(error);
  }
}

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ institutionId: string }> }) {
  if (!hasSameOrigin(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  const { institutionId } = await params;
  const context = await getAuthenticatedInstitutionContext(institutionId);
  if (!context) return NextResponse.json({ error: "Sign in with access to this institution." }, { status: 401 });
  try {
    const body = await readJson(request);
    const notificationId = body && typeof body === "object"
      ? (body as Record<string, unknown>).notificationId
      : undefined;
    if (typeof notificationId !== "string" || !notificationId) {
      return NextResponse.json({ error: "Choose a notification." }, { status: 400 });
    }
    return NextResponse.json(await markNotificationRead(context, notificationId));
  } catch (error) {
    return serviceErrorResponse(error);
  }
}
