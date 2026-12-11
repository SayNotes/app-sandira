import { SandiraError, type AppRole, type SessionIdentity } from "@sandira/shared";
import { getCurrentSession } from "./session";

/**
 * Memastikan sesi aktif memiliki salah satu peran yang diizinkan (RBAC server-side).
 */
export async function requireRole(allowedRoles: readonly AppRole[]): Promise<SessionIdentity> {
  const session = await getCurrentSession();

  if (allowedRoles.includes(session.role)) {
    return session;
  }

  if (session.role === "PUBLIK") {
    throw new SandiraError(
      "AUTH_REQUIRED",
      "Silakan masuk terlebih dahulu menggunakan token pemilih atau akun staf untuk melakukan tindakan ini.",
    );
  }

  throw new SandiraError(
    "FORBIDDEN_ROLE",
    `Peran ${session.role} tidak berhak menjalankan aksi ini. Diperlukan peran: ${allowedRoles.join(" / ")}.`,
  );
}

/**
 * Menjaga isolasi data sandbox (Bagian 16.3):
 * - Sesi sandbox HANYA boleh mengubah siklus milik sandbox_session_id-nya sendiri.
 * - Siklus nyata (sandbox_session_id === null) tidak pernah bisa diubah oleh sesi sandbox.
 * - Sesi WARGA harus terikat ke cycleId yang sama.
 */
export function assertCycleWriteAccess(
  session: SessionIdentity,
  cycle: { id: string; sandboxSessionId: string | null },
): void {
  if (session.sandboxSessionId) {
    if (cycle.sandboxSessionId !== session.sandboxSessionId) {
      throw new SandiraError(
        "FORBIDDEN_ROLE",
        "Sesi Mode Sandbox hanya dapat mengubah data studi kasus pada sesi Anda sendiri, bukan data siklus resmi.",
      );
    }
  } else if (cycle.sandboxSessionId !== null) {
    throw new SandiraError(
      "FORBIDDEN_ROLE",
      "Siklus ini milik sesi Mode Sandbox terisolasi.",
    );
  }

  if (session.role === "WARGA" && session.cycleId && session.cycleId !== cycle.id) {
    throw new SandiraError(
      "TOKEN_INVALID",
      "Token pemilih Anda terdaftar untuk siklus anggaran yang berbeda.",
    );
  }
}
