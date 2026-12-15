import { NextResponse, type NextRequest } from "next/server";
import { getAuthenticatedInstitutionContext } from "@/lib/auth";
import { approveAssessmentGrades } from "@/lib/grades";
import { hasSameOrigin, readJson, serviceErrorResponse } from "@/lib/http";

export const runtime = "nodejs";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ institutionId: string; assessmentId: string }> }
) {
  if (!hasSameOrigin(request)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }
  const { institutionId, assessmentId } = await params;
  const context = await getAuthenticatedInstitutionContext(institutionId);
  if (!context) return NextResponse.json({ error: "Sign in with access to this institution." }, { status: 401 });
  try {
    const body = await readJson(request);
    const confirm = body && typeof body === "object"
      ? (body as Record<string, unknown>).confirm
      : undefined;
    return NextResponse.json(await approveAssessmentGrades(context, assessmentId, confirm));
  } catch (error) {
    return serviceErrorResponse(error);
  }
}
