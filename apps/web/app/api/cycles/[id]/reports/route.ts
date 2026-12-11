import { apiError, apiOk, assertSameOrigin } from "@/lib/api-response";
import { requireRole } from "@/lib/auth/guards";
import { getCurrentSession } from "@/lib/auth/session";
import { generateBeritaAcaraReport } from "@/lib/services/report.service";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    assertSameOrigin(request);
    const { id } = await context.params;
    const current = await getCurrentSession();
    const session = current.sandboxSessionId
      ? { ...current, role: "PERANGKAT" as const }
      : await requireRole(["PERANGKAT", "ADMIN"]);
    const report = await generateBeritaAcaraReport(id, session);
    return apiOk(report, 201);
  } catch (err) {
    return apiError(err);
  }
}
