import { apiError, apiOk, assertSameOrigin } from "@/lib/api-response";
import { writeSessionCookie } from "@/lib/auth/session";
import { launchSandboxCaseStudy } from "@/lib/services/sandbox.service";

export async function POST(
  request: Request,
  context: { params: Promise<{ caseSlug: string }> },
) {
  try {
    assertSameOrigin(request);
    const { caseSlug } = await context.params;
    const launched = await launchSandboxCaseStudy(caseSlug);
    await writeSessionCookie(launched.session);
    return apiOk(
      {
        cycleId: launched.cycleId,
        sandboxSessionId: launched.sandboxSessionId,
        caseSlug: launched.caseSlug,
        demoVoterToken: launched.demoVoterToken,
        session: launched.session,
      },
      201,
    );
  } catch (err) {
    return apiError(err);
  }
}
