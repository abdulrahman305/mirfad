import { NextResponse, type NextRequest } from "next/server";
import { getAuthenticatedInstitutionContext } from "@/lib/auth";
import { bulkUpdateStudents, getStudentProfile } from "@/lib/students";
import { hasSameOrigin, readJson, serviceErrorResponse } from "@/lib/http";

export const runtime = "nodejs";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ institutionId: string; studentId: string }> }
) {
  const { institutionId, studentId } = await params;
  const context = await getAuthenticatedInstitutionContext(institutionId);
  if (!context) return NextResponse.json({ error: "Sign in with access to this institution." }, { status: 401 });
  try {
    return NextResponse.json({ student: await getStudentProfile(context, studentId) });
  } catch (error) {
    return serviceErrorResponse(error);
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ institutionId: string; studentId: string }> }
) {
  if (!hasSameOrigin(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  const { institutionId, studentId } = await params;
  const context = await getAuthenticatedInstitutionContext(institutionId);
  if (!context) return NextResponse.json({ error: "Sign in with access to this institution." }, { status: 401 });
  try {
    const body = await readJson(request);
    if (!body || typeof body !== "object") return NextResponse.json({ error: "Choose a student update." }, { status: 400 });
    return NextResponse.json(await bulkUpdateStudents(context, {
      ...(body as Record<string, unknown>),
      studentIds: [studentId]
    }));
  } catch (error) {
    return serviceErrorResponse(error);
  }
}
