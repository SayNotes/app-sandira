import { apiError, apiOk } from "@/lib/api-response";
import { getCycleLeaderboard } from "@/lib/services/vote.service";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const leaderboard = await getCycleLeaderboard(id);
    return apiOk(leaderboard);
  } catch (err) {
    return apiError(err);
  }
}
