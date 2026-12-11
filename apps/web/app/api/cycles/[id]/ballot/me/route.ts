import { apiError, apiOk } from "@/lib/api-response";
import { requireRole } from "@/lib/auth/guards";
import { getVoterBallotState } from "@/lib/services/vote.service";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const session = await requireRole(["WARGA"]);
    const { id } = await context.params;
    const ballot = await getVoterBallotState(id, session);
    return apiOk(ballot);
  } catch (err) {
    return apiError(err);
  }
}
