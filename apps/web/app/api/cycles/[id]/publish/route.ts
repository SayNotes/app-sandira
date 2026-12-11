import { apiError, apiOk, assertSameOrigin } from "@/lib/api-response";
import { requireRole } from "@/lib/auth/guards";
import { getCurrentSession } from "@/lib/auth/session";
import { publishCycleFinal } from "@/lib/services/report.service";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    assertSameOrigin(request);
    const { id } = await context.params;
    const current = await getCurrentSession();
    const session = current.sandboxSessionId
      ? { ...current, role: "ADMIN" as const }
      : await requireRole(["ADMIN"]);
    const result = await publishCycleFinal(id, session);
    return apiOk(result);
  } catch (err) {
    return apiError(err);
  }
}
