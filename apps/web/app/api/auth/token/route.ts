import { loginVoterTokenSchema } from "@sandira/shared";
import { apiError, apiOk, assertSameOrigin, extractClientIp } from "@/lib/api-response";
import { writeSessionCookie } from "@/lib/auth/session";
import { loginVoterWithToken } from "@/lib/services/auth.service";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const body = loginVoterTokenSchema.parse(await request.json());
    const identity = await loginVoterWithToken(
      body.cycleId,
      body.token,
      extractClientIp(request),
    );
    await writeSessionCookie(identity);
    return apiOk({ session: identity });
  } catch (err) {
    return apiError(err);
  }
}
