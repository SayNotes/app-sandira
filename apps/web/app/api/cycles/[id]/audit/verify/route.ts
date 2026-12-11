import { apiError, apiOk } from "@/lib/api-response";
import { verifyCycleHashIntegrity } from "@/lib/services/audit.service";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const verification = await verifyCycleHashIntegrity(id);
    return apiOk(verification);
  } catch (err) {
    return apiError(err);
  }
}
