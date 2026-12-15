import { NextResponse, type NextRequest } from "next/server";
import { getAuthenticatedInstitutionContext } from "@/lib/auth";
import { publishTimetablePlan } from "@/lib/timetable";
import { hasSameOrigin, readJson, serviceErrorResponse } from "@/lib/http";

export const runtime = "nodejs";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ institutionId: string; planId: string }> }
) {
  if (!hasSameOrigin(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  const { institutionId, planId } = await params;
  const context = await getAuthenticatedInstitutionContext(institutionId);
  if (!context) return NextResponse.json({ error: "Sign in with access to this institution." }, { status: 401 });
  try {
    const body = await readJson(request);
    const confirm = body && typeof body === "object" ? (body as Record<string, unknown>).confirm : undefined;
    return NextResponse.json(await publishTimetablePlan(context, planId, confirm));
  } catch (error) {
    return serviceErrorResponse(error);
  }
}
