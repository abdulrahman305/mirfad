import { NextResponse, type NextRequest } from "next/server";
import { getAuthenticatedInstitutionContext } from "@/lib/auth";
import { createStudent, searchStudents } from "@/lib/students";
import { hasSameOrigin, readJson, serviceErrorResponse } from "@/lib/http";

export const runtime = "nodejs";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ institutionId: string }> }
) {
  const { institutionId } = await params;
  const context = await getAuthenticatedInstitutionContext(institutionId);
  if (!context) return NextResponse.json({ error: "Sign in with access to this institution." }, { status: 401 });

  try {
    const query = request.nextUrl.searchParams;
    const result = await searchStudents(context, {
      query: query.get("q") ?? undefined,
      classGroupId: query.get("classGroupId") ?? undefined,
      status: query.get("status") ?? undefined,
      limit: query.has("limit") ? Number(query.get("limit")) : undefined,
      cursor: query.get("cursor") ?? undefined
    });
    return NextResponse.json(result);
  } catch (error) {
    return serviceErrorResponse(error);
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ institutionId: string }> }
) {
  if (!hasSameOrigin(request)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }
  const { institutionId } = await params;
  const context = await getAuthenticatedInstitutionContext(institutionId);
  if (!context) return NextResponse.json({ error: "Sign in with access to this institution." }, { status: 401 });
  try {
    const student = await createStudent(context, await readJson(request));
    return NextResponse.json({ student }, { status: 201 });
  } catch (error) {
    return serviceErrorResponse(error);
  }
}
