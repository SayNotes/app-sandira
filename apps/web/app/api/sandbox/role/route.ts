import { sandboxSwitchRoleSchema } from "@sandira/shared";
import { apiError, apiOk, assertSameOrigin } from "@/lib/api-response";
import { getCurrentSession, writeSessionCookie } from "@/lib/auth/session";
import { switchSandboxRole } from "@/lib/services/sandbox.service";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const body = sandboxSwitchRoleSchema.parse(await request.json());
    const current = await getCurrentSession();
    const updated = await switchSandboxRole(current, body.role, body.cycleId);
    await writeSessionCookie(updated);
    return apiOk({ session: updated });
  } catch (err) {
    return apiError(err);
  }
}
