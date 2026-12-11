import { createCycleSchema } from "@sandira/shared";
import { apiError, apiOk, assertSameOrigin } from "@/lib/api-response";
import { requireRole } from "@/lib/auth/guards";
import { createBudgetCycleRecord } from "@/lib/services/cycle.service";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const session = await requireRole(["ADMIN"]);
    const body = createCycleSchema.parse(await request.json());
    const cycle = await createBudgetCycleRecord(body, session);
    return apiOk(cycle, 201);
  } catch (err) {
    return apiError(err);
  }
}
