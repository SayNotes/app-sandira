import { NextResponse } from "next/server";
import { canonicalJson } from "@sandira/engine";
import { apiError } from "@/lib/api-response";
import {
  exportCommitV1Csv,
  getCommitV1SnapshotData,
} from "@/lib/services/vote.service";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const { searchParams } = new URL(request.url);
    const format = searchParams.get("format") === "csv" ? "csv" : "json";

    if (format === "csv") {
      const csv = await exportCommitV1Csv(id);
      return new NextResponse(csv, {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="sandira-commit-v1-${id.slice(0, 8)}.csv"`,
        },
      });
    }

    const { snapshot } = await getCommitV1SnapshotData(id);
    const canonical = canonicalJson(snapshot);
    return new NextResponse(canonical, {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="sandira-commit-v1-${id.slice(0, 8)}.canonical.json"`,
      },
    });
  } catch (err) {
    return apiError(err);
  }
}
