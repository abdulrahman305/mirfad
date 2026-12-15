import { NextResponse, type NextRequest } from "next/server";
import { getAuthenticatedInstitutionContext } from "@/lib/auth";
import {
  getClassAttendance,
  recordClassAttendance
} from "@/lib/attendance";
import {
  hasSameOrigin,
  readJson,
  serviceErrorResponse
} from "@/lib/http";

export const runtime = "nodejs";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ institutionId: string; classGroupId: string }> }
) {
  const { institutionId, classGroupId } = await params;
  const context = await getAuthenticatedInstitutionContext(institutionId);
  if (!context) return NextResponse.json({ error: "Sign in with access to this institution." }, { status: 401 });

  const date = request.nextUrl.searchParams.get("date") ?? "";
  try {
    const attendance = await getClassAttendance(context, classGroupId, date);
    return NextResponse.json({ date, classGroupId, attendance });
  } catch (error) {
    return serviceErrorResponse(error);
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ institutionId: string; classGroupId: string }> }
) {
  if (!hasSameOrigin(request)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }
  const { institutionId, classGroupId } = await params;
  const context = await getAuthenticatedInstitutionContext(institutionId);
  if (!context) return NextResponse.json({ error: "Sign in with access to this institution." }, { status: 401 });

  try {
    const body = await readJson(request);
    if (!body || typeof body !== "object" || !("date" in body) || !("entries" in body)) {
      return NextResponse.json({ error: "Provide a date and one status for every active student." }, { status: 400 });
    }
    const result = await recordClassAttendance(context, {
      classGroupId,
      date: body.date as string,
      entries: body.entries as never
    });
    return NextResponse.json(result);
  } catch (error) {
    return serviceErrorResponse(error);
  }
}
