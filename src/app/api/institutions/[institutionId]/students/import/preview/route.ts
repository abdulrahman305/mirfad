import { NextResponse, type NextRequest } from "next/server";
import { getAuthenticatedInstitutionContext } from "@/lib/auth";
import { parseStudentCsv, StudentCsvParseError } from "@/lib/student-csv";
import { previewStudentImport } from "@/lib/students";
import { hasSameOrigin, serviceErrorResponse } from "@/lib/http";

export const runtime = "nodejs";
const MAX_REQUEST_BYTES = 2.5 * 1024 * 1024;

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ institutionId: string }> }
) {
  if (!hasSameOrigin(request)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }
  const declaredSize = Number(request.headers.get("content-length") ?? 0);
  if (declaredSize > MAX_REQUEST_BYTES) {
    return NextResponse.json({ error: "CSV files must be 2 MB or smaller." }, { status: 413 });
  }

  const { institutionId } = await params;
  const context = await getAuthenticatedInstitutionContext(institutionId);
  if (!context) return NextResponse.json({ error: "Sign in with access to this institution." }, { status: 401 });

  try {
    const raw = await request.text();
    if (new TextEncoder().encode(raw).byteLength > MAX_REQUEST_BYTES) {
      return NextResponse.json({ error: "CSV files must be 2 MB or smaller." }, { status: 413 });
    }
    const body: unknown = JSON.parse(raw);
    if (!body || typeof body !== "object" || !("csv" in body) || typeof body.csv !== "string") {
      return NextResponse.json({ error: "Provide CSV text to preview." }, { status: 400 });
    }

    let rows;
    try {
      rows = parseStudentCsv(body.csv);
    } catch (error) {
      if (error instanceof StudentCsvParseError) {
        return NextResponse.json({ error: error.message }, { status: 400 });
      }
      throw error;
    }

    const result = await previewStudentImport(context, {
      classGroupId: "classGroupId" in body && typeof body.classGroupId === "string"
        ? body.classGroupId
        : undefined,
      students: rows
    });
    return NextResponse.json({
      canImport: result.canImport,
      count: rows.length,
      issues: result.issues,
      sample: result.canImport ? result.rows.slice(0, 20) : []
    });
  } catch (error) {
    if (error instanceof SyntaxError) {
      return NextResponse.json({ error: "The request body is not valid JSON." }, { status: 400 });
    }
    return serviceErrorResponse(error);
  }
}
