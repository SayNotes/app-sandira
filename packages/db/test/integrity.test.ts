import { describe, expect, it } from "vitest";
import { GENESIS_HASH } from "@sandira/shared";
import {
  auditLog,
  budgetCycles,
  createInMemoryTestDb,
  eq,
  proposalsV1,
  purgeExpiredSandboxSessions,
  qvBallots,
  regions,
  sandboxSessions,
} from "../src";

describe("Database Schema & Trigger Integritas PostgreSQL (Bagian 8.4)", () => {
  it("menegakkan trigger append-only audit_log, immutability v1_hash, dan pembekuan V1 setelah LOCKED", async () => {
    const { db, close } = await createInMemoryTestDb();
    try {
      const [region] = await db
        .insert(regions)
        .values({
          name: "Desa Uji Integritas",
          type: "DESA",
          district: "Banyumanik",
          regency: "Semarang",
          ceilingBudget: 1_200_000_000,
        })
        .returning();

      const [cycle] = await db
        .insert(budgetCycles)
        .values({
          regionId: region!.id,
          year: 2026,
          status: "DRAFT",
          creditQuota: 100,
        })
        .returning();

      // 1. Saat DRAFT: boleh tambah usulan, tetapi belum boleh memasukkan qv_ballots
      const [proposal] = await db
        .insert(proposalsV1)
        .values({
          cycleId: cycle!.id,
          code: "USL-2026-001",
          title: "Perbaikan Drainase RW 03",
          category: "INFRASTRUKTUR",
          locationTag: "RW 03",
          estBudget: 180_000_000,
        })
        .returning();

      await expect(
        db.insert(qvBallots).values({
          cycleId: cycle!.id,
          voterTokenHash: "a".repeat(64),
          proposalId: proposal!.id,
          votesCast: 5,
          creditsSpent: 25,
        }),
      ).rejects.toThrow();

      // 2. Transisi DRAFT -> VOTING: boleh isi qv_ballots & agregat, tetapi tolak ubah judul/biaya usulan
      await db
        .update(budgetCycles)
        .set({ status: "VOTING" })
        .where(eq(budgetCycles.id, cycle!.id));

      await expect(
        db
          .update(proposalsV1)
          .set({ estBudget: 99_000_000 })
          .where(eq(proposalsV1.id, proposal!.id)),
      ).rejects.toThrow();

      await db.insert(qvBallots).values({
        cycleId: cycle!.id,
        voterTokenHash: "a".repeat(64),
        proposalId: proposal!.id,
        votesCast: 5,
        creditsSpent: 25,
      });

      await db
        .update(proposalsV1)
        .set({ qvTotalVotes: 5, qvVoterCount: 1, rankOrder: 1 })
        .where(eq(proposalsV1.id, proposal!.id));

      // 3. Kunci V1 (VOTING -> LOCKED): v1_hash tidak boleh diubah lagi, status tidak boleh mundur, usulan & suara beku
      const initialV1Hash = "1".repeat(64);
      await db
        .update(budgetCycles)
        .set({
          status: "LOCKED",
          v1Hash: initialV1Hash,
          v1LockedAt: new Date(),
        })
        .where(eq(budgetCycles.id, cycle!.id));

      await expect(
        db
          .update(budgetCycles)
          .set({ v1Hash: "2".repeat(64) })
          .where(eq(budgetCycles.id, cycle!.id)),
      ).rejects.toThrow();

      await expect(
        db
          .update(budgetCycles)
          .set({ status: "VOTING" })
          .where(eq(budgetCycles.id, cycle!.id)),
      ).rejects.toThrow();

      await expect(
        db
          .update(proposalsV1)
          .set({ qvTotalVotes: 99 })
          .where(eq(proposalsV1.id, proposal!.id)),
      ).rejects.toThrow();

      await expect(
        db.delete(qvBallots).where(eq(qvBallots.cycleId, cycle!.id)),
      ).rejects.toThrow();

      // 4. audit_log append-only: menolak UPDATE dan DELETE
      const [logEntry] = await db
        .insert(auditLog)
        .values({
          cycleId: cycle!.id,
          seq: 1,
          action: "V1_LOCKED",
          entityType: "budget_cycle",
          entityId: cycle!.id,
          actorRole: "ADMIN",
          payload: { v1Hash: initialV1Hash },
          prevHash: GENESIS_HASH,
          hash: "f".repeat(64),
        })
        .returning();

      await expect(
        db
          .update(auditLog)
          .set({ action: "TAMPERED" })
          .where(eq(auditLog.id, logEntry!.id)),
      ).rejects.toThrow();

      await expect(
        db.delete(auditLog).where(eq(auditLog.id, logEntry!.id)),
      ).rejects.toThrow();
    } finally {
      await close();
    }
  });

  it("mengizinkan pembersihan sesi sandbox kedaluwarsa (> 24 jam) tanpa menyentuh siklus nyata", async () => {
    const { db, close } = await createInMemoryTestDb();
    try {
      const [region] = await db
        .insert(regions)
        .values({
          name: "Desa Sandbox",
          type: "DESA",
          ceilingBudget: 500_000_000,
          isSandbox: true,
        })
        .returning();

      const [expiredSession] = await db
        .insert(sandboxSessions)
        .values({
          caseSlug: "sukamaju-2026",
          expiresAt: new Date(Date.now() - 3600_000),
        })
        .returning();

      const [sandboxCycle] = await db
        .insert(budgetCycles)
        .values({
          regionId: region!.id,
          year: 2026,
          status: "DRAFT",
          sandboxSessionId: expiredSession!.id,
        })
        .returning();

      await db.insert(auditLog).values({
        cycleId: sandboxCycle!.id,
        seq: 1,
        action: "CYCLE_CREATED",
        entityType: "budget_cycle",
        entityId: sandboxCycle!.id,
        actorRole: "ADMIN",
        payload: {},
        prevHash: GENESIS_HASH,
        hash: "e".repeat(64),
      });

      // Tanpa purgeExpiredSandboxSessions, hapus langsung tetap ditolak trigger
      await expect(
        db.delete(sandboxSessions).where(eq(sandboxSessions.id, expiredSession!.id)),
      ).rejects.toThrow();

      const purgedCount = await purgeExpiredSandboxSessions(db);
      expect(purgedCount).toBe(1);
    } finally {
      await close();
    }
  });
});
