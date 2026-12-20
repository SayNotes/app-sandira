import { describe, expect, it } from "vitest";
import type { StoredReportPayload } from "@sandira/shared";
import { computeReportHash, verifyAuditChain } from "@sandira/engine";
import { asc, auditLog, budgetCycles, createInMemoryTestDb, diffResults, eq, reports } from "@sandira/db";
import { instantiateCaseStudy, seedDatabase } from "../src";

describe("Tiga Studi Kasus Seed Data & Sesi Sandbox (Bagian 16)", () => {
  it("mengisi 3 studi kasus sesuai target spesifikasi (Sukamaju 62,31%, Tembalang >= 85% tanpa INJECTED, Wanasari >= 3 Perlu Konfirmasi) dengan rantai hash utuh", async () => {
    const { db, close } = await createInMemoryTestDb();
    try {
      const seeded = await seedDatabase(db, "test-pepper-minimal-tiga-puluh-dua-karakter");
      expect(seeded.staffCount).toBe(3);
      expect(seeded.seededCases).toHaveLength(3);

      // 1. Verifikasi Sukamaju = 62,31%
      const sukamaju = seeded.seededCases.find((c) => c.slug === "sukamaju-2026")!;
      expect(sukamaju.alignmentScore).toBe(62.31);

      // 2. Verifikasi Tembalang >= 85% dan 0 INJECTED
      const tembalang = seeded.seededCases.find((c) => c.slug === "tembalang-2026")!;
      expect(tembalang.alignmentScore).toBeGreaterThanOrEqual(85);
      const tembalangDiffs = await db
        .select()
        .from(diffResults)
        .where(eq(diffResults.cycleId, tembalang.cycleId));
      expect(tembalangDiffs.filter((d) => d.diffStatus === "INJECTED")).toHaveLength(0);
      expect(tembalangDiffs.filter((d) => d.matchMethod === "CODE").length).toBeGreaterThanOrEqual(8);

      // 3. Verifikasi Wanasari >= 3 pasangan PENDING (Perlu Konfirmasi) & kandidat manual match
      const wanasari = seeded.seededCases.find((c) => c.slug === "wanasari-2026")!;
      const wanasariDiffs = await db
        .select()
        .from(diffResults)
        .where(eq(diffResults.cycleId, wanasari.cycleId));
      const pendingCount = wanasariDiffs.filter((d) => d.reviewState === "PENDING").length;
      const droppedCount = wanasariDiffs.filter((d) => d.diffStatus === "DROPPED").length;
      const injectedCount = wanasariDiffs.filter((d) => d.diffStatus === "INJECTED").length;
      expect(pendingCount).toBeGreaterThanOrEqual(3);
      expect(droppedCount).toBeGreaterThanOrEqual(1);
      expect(injectedCount).toBeGreaterThanOrEqual(1);

      // 4. Verifikasi rantai hash audit_log utuh di ketiga siklus
      for (const c of seeded.seededCases) {
        const logs = await db
          .select()
          .from(auditLog)
          .where(eq(auditLog.cycleId, c.cycleId))
          .orderBy(asc(auditLog.seq));

        const verification = verifyAuditChain(
          logs.map((l) => ({
            seq: l.seq,
            cycleId: l.cycleId,
            action: l.action as never,
            entityType: l.entityType,
            entityId: l.entityId,
            actorRole: l.actorRole,
            payload: l.payload,
            createdAt: l.createdAt.toISOString(),
            prevHash: l.prevHash,
            hash: l.hash,
          })),
        );
        expect(verification.valid).toBe(true);
      }

      // 5. Tembalang sudah terbit, dan laporan finalnya lolos pemeriksaan yang sama dengan halaman Cek Keaslian
      const statusOf = async (cycleId: string) =>
        (await db.select().from(budgetCycles).where(eq(budgetCycles.id, cycleId)))[0]!.status;
      expect(await statusOf(tembalang.cycleId)).toBe("PUBLISHED");
      expect(await statusOf(sukamaju.cycleId)).toBe("DIFFED");
      expect(await statusOf(wanasari.cycleId)).toBe("DIFFED");

      const tembalangReports = await db
        .select()
        .from(reports)
        .where(eq(reports.cycleId, tembalang.cycleId))
        .orderBy(asc(reports.generatedAt));
      expect(tembalangReports.map((r) => r.reportNumber)).toEqual(["BA-SDR-2026-0001", "BA-SDR-2026-0002"]);
      const final = tembalangReports[1]!;
      const payload = final.summary as unknown as StoredReportPayload;
      expect(
        computeReportHash({
          reportId: final.id,
          cycleId: final.cycleId,
          v1Hash: payload.v1Hash,
          v2Hash: payload.v2Hash,
          revision: final.v2Revision,
          summary: payload.diffSummary,
          chainHeadHash: final.chainHeadHash,
          generatedAt: final.generatedAt.toISOString(),
        }),
      ).toBe(final.reportHash);
      expect(payload.diffSummary).toMatchObject({ alignmentScore: 96.32, missingReason: 0, pendingReview: 0 });
      expect(payload.rows).toHaveLength(tembalangDiffs.length);
      expect(payload.rows.find((r) => r.status === "DROPPED")?.reason?.tag).toBe("KEWENANGAN_KABUPATEN");

      // Sesudah segel laporan final hanya ada catatan pembuatan laporan itu sendiri ("asli dan belum berubah")
      const tembalangLogs = await db
        .select()
        .from(auditLog)
        .where(eq(auditLog.cycleId, tembalang.cycleId))
        .orderBy(asc(auditLog.seq));
      const head = tembalangLogs.findIndex((l) => l.hash === final.chainHeadHash);
      expect(tembalangLogs[head]?.action).toBe("CYCLE_PUBLISHED");
      expect(tembalangLogs.slice(head + 1).map((l) => [l.action, l.entityId])).toEqual([["REPORT_GENERATED", final.id]]);

      // 6. Verifikasi sesi sandbox dimulai di status VOTING dengan token demo
      const sandboxClone = await instantiateCaseStudy(db, {
        slug: "sukamaju-2026",
        targetStage: "VOTING",
        isSandbox: true,
        pepper: "test-pepper-minimal-tiga-puluh-dua-karakter",
      });
      expect(sandboxClone.status).toBe("VOTING");
      expect(sandboxClone.sandboxSessionId).toBeTruthy();
      expect(sandboxClone.demoVoterToken).toHaveLength(14); // XXXX-XXXX-XXXX
    } finally {
      await close();
    }
  });
});
