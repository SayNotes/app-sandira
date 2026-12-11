import { apiError, apiOk } from "@/lib/api-response";
import { getDiffHistoryAndClarifications } from "@/lib/services/v2-diff.service";

export async function GET(
  _request: Request,
  context: { params: Promise<{ diffId: string }> },
) {
  try {
    const { diffId } = await context.params;
    const data = await getDiffHistoryAndClarifications(diffId);
    return apiOk(data);
  } catch (err) {
    return apiError(err);
  }
}
