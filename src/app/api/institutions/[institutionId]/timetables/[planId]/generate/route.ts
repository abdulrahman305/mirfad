import { NextResponse, type NextRequest } from "next/server";
import { getAuthenticatedInstitutionContext } from "@/lib/auth";
import { generateTimetablePlan } from "@/lib/timetable";
import { hasSameOrigin, serviceErrorResponse } from "@/lib/http";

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
    return NextResponse.json(await generateTimetablePlan(context, planId));
  } catch (error) {
    return serviceErrorResponse(error);
  }
}
