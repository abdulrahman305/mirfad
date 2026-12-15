import { NextResponse, type NextRequest } from "next/server";
import { getAuthenticatedInstitutionContext } from "@/lib/auth";
import { assertInstitutionPermission } from "@/lib/authorization";
import { getGradeReport, toCsv } from "@/lib/reports";
import { serviceErrorResponse } from "@/lib/http";

export const runtime = "nodejs";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ institutionId: string }> }
) {
  const { institutionId } = await params;
  const context = await getAuthenticatedInstitutionContext(institutionId);
  if (!context) return NextResponse.json({ error: "Sign in with access to this institution." }, { status: 401 });
  try {
    const report = await getGradeReport(context);
    if (request.nextUrl.searchParams.get("format") !== "csv") return NextResponse.json(report);
    assertInstitutionPermission(context, "reports:export");
    const rows: Array<Array<string | number | null>> = [
      ["Class", "Subject", "Approved grades", "Average percent"],
      ...report.classes.map((group) => [group.className, group.subject, group.gradeCount, group.averagePercent]),
      [],
      ["Students for staff review", "Student number", "Published assessments", "Average percent"],
      ...report.studentsNeedingReview.map((student) => [student.name, student.studentNumber, student.publishedAssessments, student.averagePercent])
    ];
    return new Response(`\uFEFF${toCsv(rows)}`, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="mirfad-approved-grades.csv"',
        "Cache-Control": "private, no-store"
      }
    });
  } catch (error) {
    return serviceErrorResponse(error);
  }
}
