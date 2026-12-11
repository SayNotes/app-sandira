import { confirmUploadV2Schema } from "@sandira/shared";
import { apiError, apiOk, assertSameOrigin } from "@/lib/api-response";
import { requireRole } from "@/lib/auth/guards";
import { getCurrentSession } from "@/lib/auth/session";
import { confirmCommitV2AndRunDiff } from "@/lib/services/v2-diff.service";

export const runtime = "nodejs";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    assertSameOrigin(request);
    const { id } = await context.params;
    const body = confirmUploadV2Schema.parse(await request.json());

    const current = await getCurrentSession();
    // Dalam mode sandbox, tombol 1-klik "Lewati ke Diff / Muat Draf Sampel" dapat dijalankan tanpa pindah login
    const session =
      body.sample === true && current.sandboxSessionId
        ? { ...current, role: "PERANGKAT" as const }
        : await requireRole(["PERANGKAT", "ADMIN"]);

    const result = await confirmCommitV2AndRunDiff(id, body, session);
    return apiOk(result, 201);
  } catch (err) {
    return apiError(err);
  }
}
