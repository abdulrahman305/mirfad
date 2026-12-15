import { NextResponse, type NextRequest } from "next/server";
import { getAuthenticatedInstitutionContext } from "@/lib/auth";
import { createTimetablePlan, listTimetablePlans } from "@/lib/timetable";
import { hasSameOrigin, readJson, serviceErrorResponse } from "@/lib/http";

export const runtime = "nodejs";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ institutionId: string }> }
) {
  const { institutionId } = await params;
  const context = await getAuthenticatedInstitutionContext(institutionId);
  if (!context) return NextResponse.json({ error: "Sign in with access to this institution." }, { status: 401 });
  try {
    return NextResponse.json({ plans: await listTimetablePlans(context) });
  } catch (error) {
    return serviceErrorResponse(error);
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ institutionId: string }> }
) {
  if (!hasSameOrigin(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  const { institutionId } = await params;
  const context = await getAuthenticatedInstitutionContext(institutionId);
  if (!context) return NextResponse.json({ error: "Sign in with access to this institution." }, { status: 401 });
  try {
    const plan = await createTimetablePlan(context, await readJson(request));
    return NextResponse.json({ plan }, { status: 201 });
  } catch (error) {
    return serviceErrorResponse(error);
  }
}
