import { apiError, apiOk } from "@/lib/api-response";
import { requireRole } from "@/lib/auth/guards";
import { listAdminCycleStats } from "@/lib/services/admin.service";

export async function GET() {
  try {
    await requireRole(["ADMIN"]);
    return apiOk(await listAdminCycleStats());
  } catch (err) {
    return apiError(err);
  }
}
