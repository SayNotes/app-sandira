import { createClarificationSchema } from "@sandira/shared";
import { apiError, apiOk, assertSameOrigin } from "@/lib/api-response";
import { requireRole } from "@/lib/auth/guards";
import { submitDiffClarification } from "@/lib/services/v2-diff.service";

export async function POST(
  request: Request,
  context: { params: Promise<{ diffId: string }> },
) {
  try {
    assertSameOrigin(request);
    const session = await requireRole(["WARGA", "AUDITOR"]);
    const { diffId } = await context.params;
    const body = createClarificationSchema.parse(await request.json());
    const result = await submitDiffClarification(diffId, body.question, session);
    return apiOk(result, 201);
  } catch (err) {
    return apiError(err);
  }
}
