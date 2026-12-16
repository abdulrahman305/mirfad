import { NextResponse, type NextRequest } from "next/server";
import { getAuthenticatedInstitutionContext } from "@/lib/auth";
import { OperationsAgentError, runOperationsTask } from "@/lib/operations-agent";
import { hasSameOrigin, readJson } from "@/lib/http";

export const runtime = "nodejs";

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
    return NextResponse.json(await runOperationsTask(context, await readJson(request)));
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("Forbidden:")) {
      return NextResponse.json({ error: "You do not have permission for this task." }, { status: 403 });
    }
    if (error instanceof OperationsAgentError) {
      const status = error.message.startsWith("The configured") ? 503 : 400;
      return NextResponse.json({ error: error.message }, { status });
    }
    return NextResponse.json({ error: "The operations request could not be completed." }, { status: 500 });
  }
}
