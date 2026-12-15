import { NextResponse, type NextRequest } from "next/server";
import { getAuthenticatedInstitutionContext } from "@/lib/auth";
import { getTimetablePlan } from "@/lib/timetable";
import { serviceErrorResponse } from "@/lib/http";

export const runtime = "nodejs";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ institutionId: string; planId: string }> }
) {
  const { institutionId, planId } = await params;
  const context = await getAuthenticatedInstitutionContext(institutionId);
  if (!context) return NextResponse.json({ error: "Sign in with access to this institution." }, { status: 401 });
  try {
    return NextResponse.json({ plan: await getTimetablePlan(context, planId) });
  } catch (error) {
    return serviceErrorResponse(error);
  }
}
