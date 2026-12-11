import { submitVoteSchema } from "@sandira/shared";
import { apiError, apiOk, assertSameOrigin } from "@/lib/api-response";
import { requireRole } from "@/lib/auth/guards";
import { castQuadraticVote } from "@/lib/services/vote.service";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    assertSameOrigin(request);
    const session = await requireRole(["WARGA"]);
    const { id } = await context.params;
    const body = submitVoteSchema.parse(await request.json());
    const result = await castQuadraticVote(id, body.allocations, session);
    return apiOk(result);
  } catch (err) {
    return apiError(err);
  }
}
