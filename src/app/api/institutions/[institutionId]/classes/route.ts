import { NextResponse, type NextRequest } from "next/server";
import { getAuthenticatedInstitutionContext } from "@/lib/auth";
import { createClassGroup } from "@/lib/students";
import { prisma } from "@/lib/prisma";
import { assertInstitutionPermission } from "@/lib/authorization";
import { getAccessibleClassIds } from "@/lib/class-scope";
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
    assertInstitutionPermission(context, "students:read");
    const accessibleClassIds = await getAccessibleClassIds(context);
    const classes = await prisma.classGroup.findMany({
      where: {
        institutionId,
        ...(accessibleClassIds === null ? {} : { id: { in: accessibleClassIds } })
      },
      orderBy: [{ academicYear: "desc" }, { name: "asc" }],
      select: { id: true, name: true, gradeLevel: true, academicYear: true }
    });
    return NextResponse.json({ classes });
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
    const classGroup = await createClassGroup(context, await readJson(request));
    return NextResponse.json({ classGroup }, { status: 201 });
  } catch (error) {
    return serviceErrorResponse(error);
  }
}
