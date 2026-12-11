import { apiError, apiOk } from "@/lib/api-response";
import { getCyclePolicyDiffView } from "@/lib/services/v2-diff.service";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const { searchParams } = new URL(request.url);
    const revParam = searchParams.get("revision");
    const revision = revParam ? Number.parseInt(revParam, 10) : undefined;
    const status = searchParams.get("status") || undefined;
    const q = searchParams.get("q") || undefined;

    const view = await getCyclePolicyDiffView(id, {
      revision: Number.isFinite(revision) ? revision : undefined,
      status,
      q,
    });
    return apiOk(view);
  } catch (err) {
    return apiError(err);
  }
}
