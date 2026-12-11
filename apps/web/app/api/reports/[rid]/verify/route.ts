import { apiError, apiOk } from "@/lib/api-response";
import { verifyBeritaAcaraReport } from "@/lib/services/report.service";

export async function GET(
  request: Request,
  context: { params: Promise<{ rid: string }> },
) {
  try {
    const { rid } = await context.params;
    const { searchParams } = new URL(request.url);
    const h = searchParams.get("h");
    const verification = await verifyBeritaAcaraReport(rid, h);
    return apiOk(verification);
  } catch (err) {
    return apiError(err);
  }
}
