import { loginStaffSchema } from "@sandira/shared";
import { apiError, apiOk, assertSameOrigin, extractClientIp } from "@/lib/api-response";
import { writeSessionCookie } from "@/lib/auth/session";
import { loginStaffWithEmail } from "@/lib/services/auth.service";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const body = loginStaffSchema.parse(await request.json());
    const identity = await loginStaffWithEmail(
      body.email,
      body.password,
      extractClientIp(request),
    );
    await writeSessionCookie(identity);
    return apiOk({ session: identity });
  } catch (err) {
    return apiError(err);
  }
}
