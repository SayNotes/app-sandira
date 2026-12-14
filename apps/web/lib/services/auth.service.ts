import bcrypt from "bcryptjs";
import {
  LOGIN_MAX_ATTEMPTS,
  LOGIN_WINDOW_MINUTES,
  SandiraError,
  type SessionIdentity,
} from "@sandira/shared";
import { hashVoterToken } from "@sandira/engine";
import {
  and,
  budgetCycles,
  count,
  eq,
  gte,
  loginAttempts,
  users,
  voterTokens,
} from "@sandira/db";
import { getReadyDb } from "../db-init";
import { getVoterTokenPepper } from "../env";

async function assertWithinRateLimit(identifier: string): Promise<void> {
  const db = await getReadyDb();
  const windowStart = new Date(Date.now() - LOGIN_WINDOW_MINUTES * 60 * 1000);
  const [row] = await db
    .select({ total: count() })
    .from(loginAttempts)
    .where(
      and(
        eq(loginAttempts.identifier, identifier),
        gte(loginAttempts.attemptedAt, windowStart),
      ),
    );

  if (Number(row?.total ?? 0) >= LOGIN_MAX_ATTEMPTS) {
    throw new SandiraError(
      "RATE_LIMITED",
      `Terlalu banyak percobaan masuk yang gagal (${LOGIN_MAX_ATTEMPTS} kali). Tunggu ${LOGIN_WINDOW_MINUTES} menit sebelum mencoba kembali.`,
    );
  }
}

/**
 * Rate limit umum berbasis tabel login_attempts: menolak bila sudah ada `max` catatan untuk
 * `identifier` dalam `windowMinutes` terakhir, lalu mencatat permintaan ini.
 */
export async function consumeRateLimit(
  identifier: string,
  max: number,
  windowMinutes: number,
  message: string,
): Promise<void> {
  const db = await getReadyDb();
  const windowStart = new Date(Date.now() - windowMinutes * 60 * 1000);
  const [row] = await db
    .select({ total: count() })
    .from(loginAttempts)
    .where(
      and(
        eq(loginAttempts.identifier, identifier),
        gte(loginAttempts.attemptedAt, windowStart),
      ),
    );

  if (Number(row?.total ?? 0) >= max) {
    throw new SandiraError("RATE_LIMITED", message);
  }
  await db.insert(loginAttempts).values({ identifier });
}

async function recordFailedAttempt(identifier: string): Promise<void> {
  const db = await getReadyDb();
  await db.insert(loginAttempts).values({ identifier });
}

async function clearFailedAttempts(identifier: string): Promise<void> {
  const db = await getReadyDb();
  await db.delete(loginAttempts).where(eq(loginAttempts.identifier, identifier));
}

export async function loginStaffWithEmail(
  email: string,
  password: string,
  clientIp: string,
): Promise<SessionIdentity> {
  const cleanEmail = email.trim().toLowerCase();
  const rateKey = `staff:${clientIp}:${cleanEmail}`;
  await assertWithinRateLimit(rateKey);

  const db = await getReadyDb();
  const [user] = await db
    .select()
    .from(users)
    .where(eq(users.email, cleanEmail))
    .limit(1);

  if (!user || !user.isActive) {
    await recordFailedAttempt(rateKey);
    throw new SandiraError(
      "AUTH_REQUIRED",
      "Email atau kata sandi belum sesuai. Silakan periksa kembali ketikan Anda.",
    );
  }

  const passwordValid = await bcrypt.compare(password, user.passwordHash);
  if (!passwordValid) {
    await recordFailedAttempt(rateKey);
    throw new SandiraError(
      "AUTH_REQUIRED",
      "Email atau kata sandi belum sesuai. Silakan periksa kembali ketikan Anda.",
    );
  }

  await clearFailedAttempts(rateKey);

  return {
    role: user.role,
    staffRole: user.role,
    userId: user.id,
    userName: user.name,
    userEmail: user.email,
  };
}

export async function loginVoterWithToken(
  cycleId: string,
  rawToken: string,
  clientIp: string,
): Promise<SessionIdentity> {
  const rateKey = `token:${clientIp}:${cycleId}`;
  await assertWithinRateLimit(rateKey);

  const db = await getReadyDb();
  const [cycle] = await db
    .select()
    .from(budgetCycles)
    .where(eq(budgetCycles.id, cycleId))
    .limit(1);

  if (!cycle) {
    throw new SandiraError("NOT_FOUND", "Tahun anggaran desa yang dipilih tidak ditemukan.");
  }

  const tokenHash = hashVoterToken(rawToken, getVoterTokenPepper());
  const [tokenRow] = await db
    .select()
    .from(voterTokens)
    .where(
      and(
        eq(voterTokens.cycleId, cycleId),
        eq(voterTokens.tokenHash, tokenHash),
      ),
    )
    .limit(1);

  if (!tokenRow || tokenRow.revoked) {
    await recordFailedAttempt(rateKey);
    throw new SandiraError(
      "TOKEN_INVALID",
      "Kode suara keluarga tidak ditemukan, sudah tidak berlaku, atau bukan untuk desa yang dipilih.",
    );
  }

  if (!tokenRow.firstUsedAt) {
    await db
      .update(voterTokens)
      .set({ firstUsedAt: new Date() })
      .where(eq(voterTokens.id, tokenRow.id));
  }

  await clearFailedAttempts(rateKey);

  return {
    role: "WARGA",
    cycleId,
    voterTokenHash: tokenHash,
    userName: `Keluarga (${tokenRow.label})`,
    ...(cycle.sandboxSessionId
      ? { sandboxSessionId: cycle.sandboxSessionId }
      : {}),
  };
}
