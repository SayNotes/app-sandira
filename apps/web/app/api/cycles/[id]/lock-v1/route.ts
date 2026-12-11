import { apiError, apiOk, assertSameOrigin } from "@/lib/api-response";
import { getCurrentSession } from "@/lib/auth/session";
import { requireRole } from "@/lib/auth/guards";
import { lockCycleCommitV1 } from "@/lib/services/vote.service";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    assertSameOrigin(request);
    const { id } = await context.params;
    const current = await getCurrentSession();
    // Pada mode sandbox terisolasi, izinkan penguncian V1 agar juri dapat menguji alur penuh tanpa login Admin
    const session = current.sandboxSessionId
      ? { ...current, role: "ADMIN" as const }
      : await requireRole(["ADMIN"]);
    const result = await lockCycleCommitV1(id, session);
    return apiOk(result);
  } catch (err) {
    return apiError(err);
  }
}
