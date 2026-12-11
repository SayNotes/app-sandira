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
      "Mode Sandbox sedang dinonaktifkan pada server ini.",
    );
  }

  const caseDef = getCaseStudyBySlug(slug);
  if (!caseDef) {
    throw new SandiraError(
      "NOT_FOUND",
      `Studi kasus "${slug}" tidak ditemukan. Pilih Sukamaju, Tembalang, atau Wanasari.`,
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
    userName: "Warga Sandbox (1 KK)",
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
    throw new SandiraError("FORBIDDEN_ROLE", "Mode Sandbox sedang dinonaktifkan.");
  }

  if (!currentSession.sandboxSessionId) {
    throw new SandiraError(
      "FORBIDDEN_ROLE",
      "Quick Role Switcher hanya tersedia di dalam sesi Mode Sandbox. Klik salah satu tombol Coba Studi Kasus di beranda terlebih dahulu.",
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
        "Siklus anggaran ini bukan milik sesi Mode Sandbox Anda.",
      );
    }
  }

  const roleDisplay: Record<SandboxRole, string> = {
    WARGA: "Warga Sandbox (1 KK)",
    AUDITOR: "Auditor BPD (Sandbox)",
    PERANGKAT: "Perangkat Desa (Sandbox)",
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
