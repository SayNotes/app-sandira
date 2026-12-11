import { apiError, apiOk, assertSameOrigin } from "@/lib/api-response";
import { requireRole } from "@/lib/auth/guards";
import { openVotingForCycle } from "@/lib/services/cycle.service";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    assertSameOrigin(request);
    const session = await requireRole(["ADMIN"]);
    const { id } = await context.params;
    const result = await openVotingForCycle(id, session);
    return apiOk(result);
  } catch (err) {
    return apiError(err);
  }
}
