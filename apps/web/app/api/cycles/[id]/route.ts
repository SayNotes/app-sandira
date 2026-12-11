import { apiError, apiOk } from "@/lib/api-response";
import { getCycleSummaryById } from "@/lib/services/cycle.service";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const summary = await getCycleSummaryById(id);
    return apiOk(summary);
  } catch (err) {
    return apiError(err);
  }
}
