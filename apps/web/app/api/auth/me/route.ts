import { apiError, apiOk } from "@/lib/api-response";
import { getCurrentSession } from "@/lib/auth/session";
import { isSandboxEnabled } from "@/lib/env";

export async function GET() {
  try {
    const session = await getCurrentSession();
    return apiOk({
      session,
      sandboxEnabled: isSandboxEnabled(),
    });
  } catch (err) {
    return apiError(err);
  }
}
