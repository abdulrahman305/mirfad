import { NextResponse, type NextRequest } from "next/server";
import { getAuthenticatedInstitutionContext } from "@/lib/auth";
import { listCommunicationRecipients } from "@/lib/communications";
import { serviceErrorResponse } from "@/lib/http";

export const runtime = "nodejs";

export async function GET(_request: NextRequest, { params }: { params: Promise<{ institutionId: string }> }) {
  const { institutionId } = await params;
  const context = await getAuthenticatedInstitutionContext(institutionId);
  if (!context) return NextResponse.json({ error: "Sign in with access to this institution." }, { status: 401 });
  try {
    return NextResponse.json({ recipients: await listCommunicationRecipients(context) });
  } catch (error) {
    return serviceErrorResponse(error);
  }
}
