import { NextResponse, type NextRequest } from "next/server";
import { getAuthenticatedInstitutionContext } from "@/lib/auth";
import { parseStudentCsv, StudentCsvParseError } from "@/lib/student-csv";
import { parseStudentXlsx, StudentXlsxParseError } from "@/lib/student-xlsx";
import { previewStudentImport } from "@/lib/students";
import { hasSameOrigin, serviceErrorResponse } from "@/lib/http";

export const runtime = "nodejs";
const MAX_REQUEST_BYTES = 3 * 1024 * 1024;

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ institutionId: string }> }
) {
  if (!hasSameOrigin(request)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }
  const declaredSize = Number(request.headers.get("content-length") ?? 0);
  if (declaredSize > MAX_REQUEST_BYTES) {
    return NextResponse.json({ error: "CSV and Excel files must be 2 MB or smaller." }, { status: 413 });
  }

  const { institutionId } = await params;
  const context = await getAuthenticatedInstitutionContext(institutionId);
  if (!context) return NextResponse.json({ error: "Sign in with access to this institution." }, { status: 401 });

  try {
    const raw = await request.text();
    if (new TextEncoder().encode(raw).byteLength > MAX_REQUEST_BYTES) {
      return NextResponse.json({ error: "CSV and Excel files must be 2 MB or smaller." }, { status: 413 });
    }
    const body: unknown = JSON.parse(raw);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Provide CSV text or an .xlsx workbook to preview." }, { status: 400 });
    }
    const payload = body as { csv?: unknown; xlsxBase64?: unknown; classGroupId?: unknown };
    let rows;
    try {
      if (typeof payload.csv === "string") {
        rows = parseStudentCsv(payload.csv);
      } else if (typeof payload.xlsxBase64 === "string") {
        const encoded = payload.xlsxBase64;
        if (!/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(encoded)) {
          return NextResponse.json({ error: "The Excel workbook encoding is invalid." }, { status: 400 });
        }
        const bytes = Buffer.from(encoded, "base64");
        if (bytes.byteLength > 2 * 1024 * 1024 || bytes.toString("base64") !== encoded) {
          return NextResponse.json({ error: "Excel files must be 2 MB or smaller and use valid base64." }, { status: 400 });
        }
        rows = parseStudentCsv(parseStudentXlsx(bytes));
      } else {
        return NextResponse.json({ error: "Provide CSV text or an .xlsx workbook to preview." }, { status: 400 });
      }
    } catch (error) {
      if (error instanceof StudentCsvParseError || error instanceof StudentXlsxParseError) {
        return NextResponse.json({ error: error.message }, { status: 400 });
      }
      throw error;
    }

    const result = await previewStudentImport(context, {
      classGroupId: typeof payload.classGroupId === "string" ? payload.classGroupId : undefined,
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
