import { NextResponse, type NextRequest } from "next/server";
import { jwtVerify } from "jose";

const SESSION_COOKIE_NAME = "sandira_session";

function getJwtSecret(): Uint8Array {
  const raw =
    process.env.SESSION_SECRET ||
    "sandira-dev-session-secret-minimum-32-bytes-long";
  return new TextEncoder().encode(raw);
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (pathname.startsWith("/admin")) {
    const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
    if (!token) {
      const loginUrl = new URL("/masuk", request.url);
      loginUrl.searchParams.set("next", pathname);
      return NextResponse.redirect(loginUrl);
    }

    try {
      const { payload } = await jwtVerify(token, getJwtSecret());
      if (payload.role !== "ADMIN") {
        // Sesi lain (warga/sandbox/staf non-admin) diarahkan ke halaman masuk agar bisa ganti akun.
        const loginUrl = new URL("/masuk", request.url);
        loginUrl.searchParams.set("next", pathname);
        loginUrl.searchParams.set("butuh", "admin");
        return NextResponse.redirect(loginUrl);
      }
    } catch {
      const loginUrl = new URL("/masuk", request.url);
      loginUrl.searchParams.set("next", pathname);
      return NextResponse.redirect(loginUrl);
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/admin/:path*"],
};
