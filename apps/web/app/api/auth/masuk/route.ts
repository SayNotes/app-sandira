import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { ERROR_CODES } from "@sandira/shared/errors";
import { DEMO_STAFF_ACCOUNTS, DEMO_VOTER_TOKENS } from "@sandira/seed-data/cases";

export const runtime = "nodejs";

/**
 * Masuk mode demo (SKPL-F-01). Mencocokkan akun staf dan token KK dari data seed.
 * Fase 3 menggantinya dengan hash kata sandi di PostgreSQL dan cookie sesi (jose).
 */
function sameSecret(a: string, b: string) {
  const ha = createHash("sha256").update(a).digest();
  const hb = createHash("sha256").update(b).digest();
  return timingSafeEqual(ha, hb);
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body || (body["mode"] !== "token" && body["mode"] !== "staff")) {
    return NextResponse.json({ error: ERROR_CODES.VALIDATION_ERROR.defaultMessage }, { status: 400 });
  }

  if (body["mode"] === "token") {
    const token = String(body["token"] ?? "").trim().toUpperCase();
    for (const [cycleId, tokens] of Object.entries(DEMO_VOTER_TOKENS)) {
      if (tokens.some((t) => sameSecret(t, token))) {
        return NextResponse.json({ role: "WARGA", name: `Warga KK ${token.split("-").pop()}`, cycleId });
      }
    }
    return NextResponse.json({ error: ERROR_CODES.TOKEN_INVALID.defaultMessage }, { status: 401 });
  }

  const email = String(body["email"] ?? "").trim().toLowerCase();
  const password = String(body["password"] ?? "");
  const account = DEMO_STAFF_ACCOUNTS.find((a) => a.email === email);
  // Selalu bandingkan agar waktu respons tidak membocorkan email mana yang terdaftar.
  const ok = sameSecret(account?.passwordPlain ?? "\u0000", password) && !!account;
  if (!ok || !account) {
    return NextResponse.json({ error: "Email atau kata sandi salah." }, { status: 401 });
  }
  return NextResponse.json({ role: account.role, name: account.name });
}
