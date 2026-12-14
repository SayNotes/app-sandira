import {
  SANDBOX_LAUNCH_MAX_PER_WINDOW,
  SANDBOX_LAUNCH_WINDOW_MINUTES,
  SandiraError,
  type SandboxRole,
  type SessionIdentity,
} from "@sandira/shared";
import { getCaseStudyBySlug, instantiateCaseStudy } from "@sandira/seed-data";
import { budgetCycles, eq } from "@sandira/db";
import { getReadyDb } from "../db-init";
import { getVoterTokenPepper, isSandboxEnabled } from "../env";
import { consumeRateLimit } from "./auth.service";

export async function launchSandboxCaseStudy(slug: string, clientIp: string): Promise<{
  cycleId: string;
  sandboxSessionId: string;
  caseSlug: string;
  demoVoterToken: string;
  session: SessionIdentity;
}> {
  if (!isSandboxEnabled()) {
    throw new SandiraError(
      "FORBIDDEN_ROLE",
      "Halaman latihan sedang tidak tersedia.",
    );
  }

  const caseDef = getCaseStudyBySlug(slug);
  if (!caseDef) {
    throw new SandiraError(
      "NOT_FOUND",
      `Contoh desa "${slug}" tidak ditemukan. Silakan pilih Sukamaju, Tembalang, atau Wanasari.`,
    );
  }

  await consumeRateLimit(
    `sandbox:${clientIp}`,
    SANDBOX_LAUNCH_MAX_PER_WINDOW,
    SANDBOX_LAUNCH_WINDOW_MINUTES,
    `Simulasi sudah dimulai ${SANDBOX_LAUNCH_MAX_PER_WINDOW} kali dari jaringan ini dalam ${SANDBOX_LAUNCH_WINDOW_MINUTES} menit terakhir. Lanjutkan simulasi yang sudah terbuka, atau coba lagi nanti.`,
  );

  const db = await getReadyDb();
  const created = await instantiateCaseStudy(db, {
    slug: caseDef.slug,
    targetStage: "VOTING",
    isSandbox: true,
    pepper: getVoterTokenPepper(),
  });

  const session: SessionIdentity = {
    role: "WARGA",
    userName: "Warga (latihan)",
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
    throw new SandiraError("FORBIDDEN_ROLE", "Halaman latihan sedang tidak tersedia.");
  }

  if (!currentSession.sandboxSessionId) {
    throw new SandiraError(
      "FORBIDDEN_ROLE",
      "Ganti peran hanya bisa dilakukan di halaman latihan. Buka Coba Simulasi terlebih dahulu.",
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
        "Latihan Anda sedang terhubung ke desa lain. Silakan mulai ulang latihannya.",
      );
    }
  }

  const roleDisplay: Record<SandboxRole, string> = {
    WARGA: "Warga (latihan)",
    AUDITOR: "Pengawas BPD (latihan)",
    PERANGKAT: "Perangkat Desa (latihan)",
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
