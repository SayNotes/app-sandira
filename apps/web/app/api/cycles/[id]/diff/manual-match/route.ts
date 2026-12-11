import { manualMatchSchema } from "@sandira/shared";
import { apiError, apiOk, assertSameOrigin } from "@/lib/api-response";
import { requireRole } from "@/lib/auth/guards";
import { matchDroppedAndInjectedManually } from "@/lib/services/v2-diff.service";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    assertSameOrigin(request);
    const session = await requireRole(["AUDITOR", "ADMIN"]);
    const { id } = await context.params;
    const body = manualMatchSchema.parse(await request.json());
    const result = await matchDroppedAndInjectedManually(
      id,
      body.droppedDiffId,
      body.injectedDiffId,
      session,
    );
    return apiOk(result);
  } catch (err) {
    return apiError(err);
  }
}
