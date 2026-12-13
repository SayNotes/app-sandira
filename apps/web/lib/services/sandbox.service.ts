import {
  SandiraError,
  type SandboxRole,
  type SessionIdentity,
} from "@sandira/shared";
import { getCaseStudyBySlug, instantiateCaseStudy } from "@sandira/seed-data";
import { budgetCycles, eq } from "@sandira/db";
import { getReadyDb } from "../db-init";
import { getVoterTokenPepper, isSandboxEnabled } from "../env";

export async function launchSandboxCaseStudy(slug: string): Promise<{
  cycleId: string;
  sandboxSessionId: string;
  caseSlug: string;
  demoVoterToken: string;
  session: SessionIdentity;
}> {
  if (!isSandboxEnabled()) {
    throw new SandiraError(
      "FORBIDDEN_ROLE",
      "Mode simulasi sedang dinonaktifkan pada server ini.",
    );
  }

  const caseDef = getCaseStudyBySlug(slug);
  if (!caseDef) {
    throw new SandiraError(
      "NOT_FOUND",
      `Contoh desa "${slug}" tidak ditemukan. Silakan pilih Sukamaju, Tembalang, atau Wanasari.`,
    );
  }

  const db = await getReadyDb();
  const created = await instantiateCaseStudy(db, {
    slug: caseDef.slug,
    targetStage: "VOTING",
    isSandbox: true,
    pepper: getVoterTokenPepper(),
  });

  const session: SessionIdentity = {
    role: "WARGA",
    userName: "Warga Pemilih (Simulasi)",
    cycleId: created.cycleId,
    voterTokenHash: created.demoVoterTokenHash,
    sandboxSessionId: created.sandboxSessionId!,
    caseSlug: caseDef.slug,
  };

  return {
    cycleId: created.cycleId,
    sandboxSessionId: created.sandboxSessionId!,
    caseSlug: caseDef.slug,
    demoVoterToken: created.demoVoterToken,
    session,
  };
}

export async function switchSandboxRole(
  currentSession: SessionIdentity,
  nextRole: SandboxRole,
  requestedCycleId?: string,
): Promise<SessionIdentity> {
  if (!isSandboxEnabled()) {
    throw new SandiraError("FORBIDDEN_ROLE", "Mode simulasi sedang dinonaktifkan.");
  }

  if (!currentSession.sandboxSessionId) {
    throw new SandiraError(
      "FORBIDDEN_ROLE",
      "Ganti peran langsung hanya tersedia di dalam mode simulasi. Silakan mulai dari halaman Coba Simulasi terlebih dahulu.",
    );
  }

  const targetCycleId = requestedCycleId ?? currentSession.cycleId;
  if (targetCycleId) {
    const db = await getReadyDb();
    const [cycle] = await db
      .select()
      .from(budgetCycles)
      .where(eq(budgetCycles.id, targetCycleId))
      .limit(1);

    if (!cycle || cycle.sandboxSessionId !== currentSession.sandboxSessionId) {
      throw new SandiraError(
        "FORBIDDEN_ROLE",
        "Halaman desa ini bukan bagian dari sesi simulasi Anda.",
      );
    }
  }

  const roleDisplay: Record<SandboxRole, string> = {
    WARGA: "Warga Pemilih (Simulasi)",
    AUDITOR: "Pengawas Desa / BPD (Simulasi)",
    PERANGKAT: "Perangkat Desa (Simulasi)",
  };

  return {
    role: nextRole,
    userName: roleDisplay[nextRole],
    cycleId: targetCycleId,
    voterTokenHash: currentSession.voterTokenHash,
    sandboxSessionId: currentSession.sandboxSessionId,
    caseSlug: currentSession.caseSlug,
  };
}
