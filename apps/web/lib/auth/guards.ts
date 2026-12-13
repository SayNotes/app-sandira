import { ROLE_LABELS, SandiraError, type AppRole, type SessionIdentity } from "@sandira/shared";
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
      "Silakan masuk terlebih dahulu menggunakan kartu suara keluarga atau akun pengurus desa untuk melakukan ini.",
    );
  }

  throw new SandiraError(
    "FORBIDDEN_ROLE",
    `Anda sedang masuk sebagai ${ROLE_LABELS[session.role]}. Bagian ini hanya bisa dilakukan oleh ${allowedRoles.map((r) => ROLE_LABELS[r]).join(" / ")}.`,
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
        "Sesi simulasi hanya dapat mengubah data latihan pada halaman simulasi Anda sendiri, bukan data desa resmi.",
      );
    }
  } else if (cycle.sandboxSessionId !== null) {
    throw new SandiraError(
      "FORBIDDEN_ROLE",
      "Halaman ini adalah data latihan simulasi terpisah.",
    );
  }

  if (session.role === "WARGA" && session.cycleId && session.cycleId !== cycle.id) {
    throw new SandiraError(
      "TOKEN_INVALID",
      "Kartu suara keluarga Anda terdaftar untuk desa atau tahun anggaran yang berbeda.",
    );
  }
}
