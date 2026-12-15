import { NextResponse, type NextRequest } from "next/server";
import { getAuthenticatedInstitutionContext } from "@/lib/auth";
import { getTeacherAvailability, setTeacherAvailability } from "@/lib/timetable";
import { hasSameOrigin, readJson, serviceErrorResponse } from "@/lib/http";

export const runtime = "nodejs";

export async function GET(request: NextRequest, { params }: { params: Promise<{ institutionId: string }> }) {
  const { institutionId } = await params;
  const context = await getAuthenticatedInstitutionContext(institutionId);
  if (!context) return NextResponse.json({ error: "Sign in with access to this institution." }, { status: 401 });
  const teacherUserId = request.nextUrl.searchParams.get("teacherUserId") ?? "";
  try {
    return NextResponse.json({ availability: await getTeacherAvailability(context, teacherUserId) });
  } catch (error) {
    return serviceErrorResponse(error);
  }
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ institutionId: string }> }) {
  if (!hasSameOrigin(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  const { institutionId } = await params;
  const context = await getAuthenticatedInstitutionContext(institutionId);
  if (!context) return NextResponse.json({ error: "Sign in with access to this institution." }, { status: 401 });
  try {
    return NextResponse.json(await setTeacherAvailability(context, await readJson(request)));
  } catch (error) {
    return serviceErrorResponse(error);
  }
}
