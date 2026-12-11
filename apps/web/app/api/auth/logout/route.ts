import { apiError, apiOk, assertSameOrigin } from "@/lib/api-response";
import { clearSessionCookie } from "@/lib/auth/session";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    await clearSessionCookie();
    return apiOk({ loggedOut: true });
  } catch (err) {
    return apiError(err);
  }
}
