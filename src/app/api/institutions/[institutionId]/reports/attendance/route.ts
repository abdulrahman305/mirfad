import { NextResponse, type NextRequest } from "next/server";
import { getAuthenticatedInstitutionContext } from "@/lib/auth";
import { assertInstitutionPermission } from "@/lib/authorization";
import { getAttendanceReport, toCsv } from "@/lib/reports";
import { serviceErrorResponse } from "@/lib/http";

export const runtime = "nodejs";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ institutionId: string }> }
) {
  const { institutionId } = await params;
  const context = await getAuthenticatedInstitutionContext(institutionId);
  if (!context) return NextResponse.json({ error: "Sign in with access to this institution." }, { status: 401 });
  const query = request.nextUrl.searchParams;
  try {
    const report = await getAttendanceReport(context, {
      from: query.get("from"),
      to: query.get("to"),
      classGroupId: query.get("classGroupId") ?? undefined
    });
    if (query.get("format") !== "csv") return NextResponse.json(report);
    assertInstitutionPermission(context, "reports:export");
    const rows: Array<Array<string | number | null>> = [
      ["Date", "Student number", "Student", "Class", "Status"],
      ...report.records.map((record) => [
        record.date,
        record.student.studentNumber,
        `${record.student.firstName} ${record.student.lastName}`,
        record.student.classGroup?.name ?? "",
        record.status
      ])
    ];
    return new Response(`\uFEFF${toCsv(rows)}`, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="mirfad-attendance-${report.range.from}-${report.range.to}.csv"`,
        "Cache-Control": "private, no-store"
      }
    });
  } catch (error) {
    return serviceErrorResponse(error);
  }
}
