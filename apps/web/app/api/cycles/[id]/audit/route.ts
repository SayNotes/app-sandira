import { apiError, apiOk } from "@/lib/api-response";
import { listCycleAuditEntries } from "@/lib/services/audit.service";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const { searchParams } = new URL(request.url);
    const afterParam = searchParams.get("after");
    const afterSeq = afterParam ? Number.parseInt(afterParam, 10) : 0;

    const data = await listCycleAuditEntries(
      id,
      Number.isFinite(afterSeq) ? afterSeq : 0,
    );
    return apiOk(data);
  } catch (err) {
    return apiError(err);
  }
}
