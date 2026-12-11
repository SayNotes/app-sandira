import { diffReviewDecisionSchema } from "@sandira/shared";
import { apiError, apiOk, assertSameOrigin } from "@/lib/api-response";
import { requireRole } from "@/lib/auth/guards";
import { reviewPendingDiffMatch } from "@/lib/services/v2-diff.service";

export async function POST(
  request: Request,
  context: { params: Promise<{ diffId: string }> },
) {
  try {
    assertSameOrigin(request);
    // Pemisahan tegas RBAC: PERANGKAT dilarang mengonfirmasi/menolak pasangan diff miliknya sendiri
    const session = await requireRole(["AUDITOR", "ADMIN"]);
    const { diffId } = await context.params;
    const body = diffReviewDecisionSchema.parse(await request.json());
    const result = await reviewPendingDiffMatch(diffId, body.decision, session);
    return apiOk(result);
  } catch (err) {
    return apiError(err);
  }
}
