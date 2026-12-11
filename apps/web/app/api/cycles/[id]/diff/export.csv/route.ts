import { NextResponse } from "next/server";
import { apiError } from "@/lib/api-response";
import { exportPolicyDiffCsv } from "@/lib/services/v2-diff.service";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const { searchParams } = new URL(request.url);
    const revParam = searchParams.get("revision");
    const revision = revParam ? Number.parseInt(revParam, 10) : undefined;

    const csv = await exportPolicyDiffCsv(
      id,
      Number.isFinite(revision) ? revision : undefined,
    );

    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="sandira-diff-${id.slice(0, 8)}.csv"`,
      },
    });
  } catch (err) {
    return apiError(err);
  }
}
