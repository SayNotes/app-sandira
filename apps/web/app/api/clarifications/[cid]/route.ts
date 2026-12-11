import { answerClarificationSchema } from "@sandira/shared";
import { apiError, apiOk, assertSameOrigin } from "@/lib/api-response";
import { requireRole } from "@/lib/auth/guards";
import { replyToClarification } from "@/lib/services/v2-diff.service";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ cid: string }> },
) {
  try {
    assertSameOrigin(request);
    const session = await requireRole(["PERANGKAT", "ADMIN"]);
    const { cid } = await context.params;
    const body = answerClarificationSchema.parse(await request.json());
    const updated = await replyToClarification(cid, body, session);
    return apiOk(updated);
  } catch (err) {
    return apiError(err);
  }
}
