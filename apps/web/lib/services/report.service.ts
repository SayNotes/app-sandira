import { randomUUID } from "node:crypto";
import {
  GENESIS_HASH,
  SandiraError,
  type AuditAction,
  type AuditChainEntryInput,
  type DiffRowViewDto,
  type DiffSummaryDto,
  type ReportVerificationOutcome,
  type SessionIdentity,
} from "@sandira/shared";
import { computeReportHash, verifyAuditChain } from "@sandira/engine";
import {
  and,
  asc,
  auditLog,
  ballotSubmissions,
  budgetCycles,
  clarifications,
  count,
  desc,
  diffResults,
  eq,
  inArray,
  regions,
  reports,
} from "@sandira/db";
import { assertCycleWriteAccess } from "../auth/guards";
import { getReadyDb } from "../db-init";
import { appendAuditEntryInTx, verifyCycleHashIntegrity } from "./audit.service";
import { getCyclePolicyDiffView } from "./v2-diff.service";

export interface StoredReportPayload {
  reportNumber: string;
  regionName: string;
  regionType: string;
  district: string | null;
  regency: string | null;
  year: number;
  v1Hash: string;
  v1LockedAt: string | null;
  v2Hash: string;
  v2Revision: number;
  ballotCount: number;
  diffSummary: DiffSummaryDto;
  rows: DiffRowViewDto[];
  openClarifications: Array<{
    id: string;
    diffTitle: string;
    question: string;
    createdAt: string;
  }>;
}

export async function generateBeritaAcaraReport(
  cycleId: string,
  session: SessionIdentity,
) {
  const db = await getReadyDb();
  const [cycle] = await db
    .select()
    .from(budgetCycles)
    .where(eq(budgetCycles.id, cycleId))
    .limit(1);

  if (!cycle) {
    throw new SandiraError("NOT_FOUND", "Data anggaran desa tidak ditemukan. Silakan kembali ke beranda lalu pilih desa Anda.");
  }
  assertCycleWriteAccess(session, cycle);

  if (cycle.status !== "DIFFED" && cycle.status !== "PUBLISHED") {
    throw new SandiraError(
      "CYCLE_INVALID_STATUS",
      "Berita Acara baru bisa dibuat setelah anggaran akhir desa diunggah dan dibandingkan dengan usulan warga.",
    );
  }

  if (!cycle.v1Hash || !cycle.v2Hash) {
    throw new SandiraError(
      "CYCLE_INVALID_STATUS",
      "Hasil suara warga atau dokumen anggaran akhir belum tersedia.",
    );
  }

  const [region] = await db
    .select()
    .from(regions)
    .where(eq(regions.id, cycle.regionId))
    .limit(1);

  const diffView = await getCyclePolicyDiffView(cycleId, {
    revision: cycle.v2Revision,
  });

  if (!diffView.summary) {
    throw new SandiraError(
      "CYCLE_INVALID_STATUS",
      "Ringkasan perbandingan belum tersedia.",
    );
  }

  const [existingReportCount] = await db
    .select({ total: count() })
    .from(reports)
    .where(eq(reports.cycleId, cycleId));

  const seqNum = Number(existingReportCount?.total ?? 0) + 1;
  const reportNumber = `BA-SDR-${cycle.year}-${String(seqNum).padStart(4, "0")}`;

  const lockLogs = await db
    .select()
    .from(auditLog)
    .where(and(eq(auditLog.cycleId, cycleId), eq(auditLog.action, "V1_LOCKED")))
    .limit(1);

  const [subCount] = await db
    .select({ total: count() })
    .from(ballotSubmissions)
    .where(eq(ballotSubmissions.cycleId, cycleId));

  const ballotCount =
    typeof lockLogs[0]?.payload?.ballotCount === "number"
      ? (lockLogs[0].payload.ballotCount as number)
      : Number(subCount?.total ?? 0);

  const rowIds = diffView.rows.map((r) => r.id);
  const openClarifsDb =
    rowIds.length > 0
      ? await db
          .select()
          .from(clarifications)
          .where(
            and(
              inArray(clarifications.diffId, rowIds),
              eq(clarifications.status, "OPEN"),
            ),
          )
      : [];

  const rowTitleById = new Map(
    diffView.rows.map((r) => [
      r.id,
      r.v1?.title ?? r.v2?.title ?? "Pos Anggaran",
    ]),
  );

  return await db.transaction(async (tx) => {
    const latestAudit = await tx
      .select({ hash: auditLog.hash })
      .from(auditLog)
      .where(eq(auditLog.cycleId, cycleId))
      .orderBy(desc(auditLog.seq))
      .limit(1);

    const chainHeadHash = latestAudit[0]?.hash ?? GENESIS_HASH;
    const reportId = randomUUID();
    const generatedAt = new Date();
    const generatedAtIso = generatedAt.toISOString();

    const reportHash = computeReportHash({
      reportId,
      cycleId,
      v1Hash: cycle.v1Hash!,
      v2Hash: cycle.v2Hash!,
      revision: cycle.v2Revision,
      summary: diffView.summary!,
      chainHeadHash,
      generatedAt: generatedAtIso,
    });

    const storedPayload: StoredReportPayload = {
      reportNumber,
      regionName: region?.name ?? "Wilayah",
      regionType: region?.type ?? "DESA",
      district: region?.district ?? null,
      regency: region?.regency ?? null,
      year: cycle.year,
      v1Hash: cycle.v1Hash!,
      v1LockedAt: cycle.v1LockedAt?.toISOString() ?? null,
      v2Hash: cycle.v2Hash!,
      v2Revision: cycle.v2Revision,
      ballotCount,
      diffSummary: diffView.summary!,
      rows: diffView.rows,
      openClarifications: openClarifsDb.map((c) => ({
        id: c.id,
        diffTitle: rowTitleById.get(c.diffId) ?? "Pos Anggaran",
        question: c.question,
        createdAt: c.createdAt.toISOString(),
      })),
    };

    await tx.insert(reports).values({
      id: reportId,
      cycleId,
      v2Revision: cycle.v2Revision,
      reportNumber,
      summary: storedPayload as unknown as Record<string, unknown>,
      reportHash,
      chainHeadHash,
      generatedBy: session.userId ?? null,
      generatedAt,
    });

    await appendAuditEntryInTx(tx, {
      cycleId,
      action: "REPORT_GENERATED",
      entityType: "report",
      entityId: reportId,
      actorRole: session.role,
      actorRef: session.userId ?? null,
      payload: {
        reportId,
        reportNumber,
        reportHash,
        v2Revision: cycle.v2Revision,
      },
    });

    return {
      reportId,
      reportNumber,
      reportHash,
      chainHeadHash,
      generatedAt: generatedAtIso,
    };
  });
}

export async function getReportRecord(reportId: string) {
  const db = await getReadyDb();
  const [report] = await db
    .select()
    .from(reports)
    .where(eq(reports.id, reportId))
    .limit(1);

  if (!report) {
    throw new SandiraError("NOT_FOUND", "Laporan Berita Acara tidak ditemukan.");
  }

  return {
    id: report.id,
    cycleId: report.cycleId,
    v2Revision: report.v2Revision,
    reportNumber: report.reportNumber,
    reportHash: report.reportHash,
    chainHeadHash: report.chainHeadHash,
    generatedAt: report.generatedAt.toISOString(),
    payload: report.summary as unknown as StoredReportPayload,
  };
}

/**
 * Memverifikasi keaslian laporan Berita Acara berdasarkan QR (Bagian 14.3):
 * - VALID_INTACT: Asli & Utuh
 * - VALID_OUTDATED: Asli, tetapi ada pembaruan setelah laporan diterbitkan
 * - INVALID: Laporan tidak ditemukan, parameter h tidak cocok, atau rantai hash rusak
 */
export async function verifyBeritaAcaraReport(
  reportId: string,
  shortHashParam?: string | null,
) {
  const db = await getReadyDb();
  const [report] = await db
    .select()
    .from(reports)
    .where(eq(reports.id, reportId))
    .limit(1);

  if (!report) {
    return {
      outcome: "INVALID" as ReportVerificationOutcome,
      reason: "Nomor laporan ini tidak terdaftar di sistem resmi Sandira.",
      report: null,
      subsequentEntries: [],
      latestReportId: null,
    };
  }

  const payload = report.summary as unknown as StoredReportPayload;

  if (shortHashParam && shortHashParam.trim().length > 0) {
    const cleanH = shortHashParam.trim().toLowerCase();
    if (!report.reportHash.startsWith(cleanH)) {
      return {
        outcome: "INVALID" as ReportVerificationOutcome,
        reason:
          "Kode segel pada QR tidak cocok dengan laporan resmi yang tersimpan. Cetakan dokumen ini kemungkinan telah diubah.",
        report: {
          id: report.id,
          cycleId: report.cycleId,
          reportNumber: report.reportNumber,
          reportHash: report.reportHash,
          generatedAt: report.generatedAt.toISOString(),
          payload,
        },
        subsequentEntries: [],
        latestReportId: null,
      };
    }
  }

  const recomputedReportHash = computeReportHash({
    reportId: report.id,
    cycleId: report.cycleId,
    v1Hash: payload.v1Hash,
    v2Hash: payload.v2Hash,
    revision: report.v2Revision,
    summary: payload.diffSummary,
    chainHeadHash: report.chainHeadHash,
    generatedAt: report.generatedAt.toISOString(),
  });

  if (recomputedReportHash !== report.reportHash) {
    return {
      outcome: "INVALID" as ReportVerificationOutcome,
      reason: "Data ringkasan laporan telah berubah setelah laporan diterbitkan.",
      report: null,
      subsequentEntries: [],
      latestReportId: null,
    };
  }

  const cycleIntegrity = await verifyCycleHashIntegrity(report.cycleId);
  if (!cycleIntegrity.intact) {
    return {
      outcome: "INVALID" as ReportVerificationOutcome,
      reason: !cycleIntegrity.chain.valid
        ? cycleIntegrity.chain.reason
        : "Data hasil suara warga tidak lagi cocok dengan kode segel yang dikunci.",
      report: null,
      subsequentEntries: [],
      latestReportId: null,
    };
  }

  const logs = await db
    .select()
    .from(auditLog)
    .where(eq(auditLog.cycleId, report.cycleId))
    .orderBy(asc(auditLog.seq));

  const chainInputs: AuditChainEntryInput[] = logs.map((l) => ({
    seq: l.seq,
    cycleId: l.cycleId,
    action: l.action as AuditAction,
    entityType: l.entityType,
    entityId: l.entityId,
    actorRole: l.actorRole,
    payload: l.payload,
    createdAt: l.createdAt.toISOString(),
    prevHash: l.prevHash,
    hash: l.hash,
  }));

  const fullVerify = verifyAuditChain(chainInputs);
  if (!fullVerify.valid) {
    return {
      outcome: "INVALID" as ReportVerificationOutcome,
      reason: fullVerify.reason,
      report: null,
      subsequentEntries: [],
      latestReportId: null,
    };
  }

  const headEntryIdx = logs.findIndex((l) => l.hash === report.chainHeadHash);
  if (report.chainHeadHash !== GENESIS_HASH && headEntryIdx === -1) {
    return {
      outcome: "INVALID" as ReportVerificationOutcome,
      reason: "Catatan penerbitan laporan ini tidak ditemukan di riwayat desa.",
      report: null,
      subsequentEntries: [],
      latestReportId: null,
    };
  }

  // Abaikan entri REPORT_GENERATED milik laporan ini sendiri yang ditulis sesaat sesudah perhitungan report_hash
  const afterEntries = logs
    .slice(headEntryIdx + 1)
    .filter(
      (l) =>
        !(l.action === "REPORT_GENERATED" && l.entityId === report.id),
    );

  const latestReports = await db
    .select({ id: reports.id })
    .from(reports)
    .where(eq(reports.cycleId, report.cycleId))
    .orderBy(desc(reports.generatedAt))
    .limit(1);

  const latestReportId = latestReports[0]?.id ?? report.id;

  const outcome: ReportVerificationOutcome =
    afterEntries.length === 0 ? "VALID_INTACT" : "VALID_OUTDATED";

  return {
    outcome,
    reason:
      outcome === "VALID_INTACT"
        ? "Berita Acara ini asli, kode segelnya cocok, dan seluruh catatan musyawarah tetap utuh tanpa perubahan."
        : `Berita Acara ini asli saat diterbitkan, namun setelahnya ada ${afterEntries.length} catatan perubahan baru.`,
    report: {
      id: report.id,
      cycleId: report.cycleId,
      reportNumber: report.reportNumber,
      reportHash: report.reportHash,
      chainHeadHash: report.chainHeadHash,
      generatedAt: report.generatedAt.toISOString(),
      payload,
    },
    subsequentEntries: afterEntries.map((e) => ({
      seq: e.seq,
      action: e.action,
      actorRole: e.actorRole,
      createdAt: e.createdAt.toISOString(),
      hash: e.hash,
    })),
    latestReportId,
  };
}

export async function publishCycleFinal(cycleId: string, session: SessionIdentity) {
  const db = await getReadyDb();
  const [cycle] = await db
    .select()
    .from(budgetCycles)
    .where(eq(budgetCycles.id, cycleId))
    .limit(1);

  if (!cycle) {
    throw new SandiraError("NOT_FOUND", "Data anggaran desa tidak ditemukan. Silakan kembali ke beranda lalu pilih desa Anda.");
  }
  assertCycleWriteAccess(session, cycle);

  if (cycle.status !== "DIFFED") {
    throw new SandiraError(
      "CYCLE_INVALID_STATUS",
      "Anggaran desa harus dibandingkan dengan usulan warga terlebih dahulu sebelum Berita Acara diterbitkan.",
    );
  }

  const [pendingRow] = await db
    .select({ total: count() })
    .from(diffResults)
    .where(
      and(
        eq(diffResults.cycleId, cycleId),
        eq(diffResults.v2Revision, cycle.v2Revision),
        eq(diffResults.reviewState, "PENDING"),
      ),
    );

  if (Number(pendingRow?.total ?? 0) > 0) {
    throw new SandiraError(
      "VALIDATION_ERROR",
      `Masih ada ${pendingRow?.total} kegiatan mirip yang menunggu pemeriksaan Pengawas Desa (BPD). Selesaikan pemeriksaan terlebih dahulu.`,
    );
  }

  const [repCount] = await db
    .select({ total: count() })
    .from(reports)
    .where(eq(reports.cycleId, cycleId));

  if (Number(repCount?.total ?? 0) < 1) {
    throw new SandiraError(
      "VALIDATION_ERROR",
      "Buat Berita Acara terlebih dahulu sebelum mengumumkannya ke warga.",
    );
  }

  return await db.transaction(async (tx) => {
    await tx
      .update(budgetCycles)
      .set({ status: "PUBLISHED" })
      .where(eq(budgetCycles.id, cycleId));

    const audit = await appendAuditEntryInTx(tx, {
      cycleId,
      action: "CYCLE_PUBLISHED",
      entityType: "budget_cycle",
      entityId: cycleId,
      actorRole: session.role,
      actorRef: session.userId ?? null,
      payload: {
        v1Hash: cycle.v1Hash,
        v2Hash: cycle.v2Hash,
        v2Revision: cycle.v2Revision,
      },
    });

    return {
      status: "PUBLISHED" as const,
      auditHash: audit.hash,
    };
  });
}
