import { saveDiffReasonSchema } from "@sandira/shared";
import { apiError, apiOk, assertSameOrigin } from "@/lib/api-response";
import { requireRole } from "@/lib/auth/guards";
import { saveDiffCommitReason } from "@/lib/services/v2-diff.service";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ diffId: string }> },
) {
  try {
    assertSameOrigin(request);
    const session = await requireRole(["PERANGKAT", "ADMIN"]);
    const { diffId } = await context.params;
    const body = saveDiffReasonSchema.parse(await request.json());
    const result = await saveDiffCommitReason(diffId, body, session);
    return apiOk(result);
  } catch (err) {
    return apiError(err);
  }
}
