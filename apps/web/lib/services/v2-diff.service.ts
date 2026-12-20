import { randomUUID } from "node:crypto";
import {
  CATEGORIES,
  CATEGORY_LABELS,
  DIFF_STATUS_LABELS,
  MAX_IMPORT_BYTES,
  REASON_TAG_LABELS,
  SandiraError,
  type Category,
  type ColumnMapping,
  type DiffRowViewDto,
  type DiffStatus,
  type ReasonTag,
  type SessionIdentity,
} from "@sandira/shared";
import {
  computeAlignmentVotes,
  computeDiffSummary,
  computePolicyDiff,
  computeV2Hash,
  evaluateImportedTable,
  pairRowsManually,
  parseCsvToRawTable,
  parseXlsxToRawTable,
  requiresOfficialReason,
  serializeSafeCsv,
  sha256Hex,
  splitRejectedPair,
} from "@sandira/engine";
import {
  CASE_STUDIES,
  buildCaseStudyV2Csv,
  getCaseStudyBySlug,
} from "@sandira/seed-data";
import {
  and,
  asc,
  auditLog,
  budgetCycles,
  budgetItemsV2,
  clarifications,
  desc,
  diffResults,
  eq,
  proposalsV1,
  regions,
  sandboxSessions,
  users,
  v2Imports,
} from "@sandira/db";
import { assertCycleWriteAccess } from "../auth/guards";
import { getReadyDb } from "../db-init";
import { readPrivateObject, savePrivateObject } from "../storage";
import { appendAuditEntryInTx } from "./audit.service";
import { lockCycleCommitV1 } from "./vote.service";

function detectFileFormat(fileName: string): "csv" | "xlsx" {
  const lower = fileName.trim().toLowerCase();
  if (lower.endsWith(".csv")) return "csv";
  if (lower.endsWith(".xlsx")) return "xlsx";
  throw new SandiraError(
    "IMPORT_FILE_INVALID",
    "Jenis file belum didukung. Silakan pilih file tabel Excel (.xlsx) atau CSV (.csv).",
  );
}

export async function previewCommitV2File(
  cycleId: string,
  fileName: string,
  fileBuffer: Buffer,
  session: SessionIdentity,
  overrideMapping?: Partial<ColumnMapping>,
) {
  if (fileBuffer.byteLength > MAX_IMPORT_BYTES) {
    throw new SandiraError(
      "IMPORT_TOO_LARGE",
      "Ukuran file melebihi batas maksimal 2 MB.",
    );
  }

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

  if (cycle.status !== "LOCKED" && cycle.status !== "DIFFED") {
    throw new SandiraError(
      "CYCLE_INVALID_STATUS",
      "Dokumen anggaran akhir hanya dapat diunggah setelah hasil suara warga dikunci.",
    );
  }

  const format = detectFileFormat(fileName);
  const rawTable =
    format === "csv"
      ? parseCsvToRawTable(fileBuffer)
      : await parseXlsxToRawTable(fileBuffer);

  const evaluated = evaluateImportedTable(rawTable, overrideMapping);
  const uploadKey = `u_${randomUUID().replace(/-/g, "").slice(0, 16)}.${format}`;
  const metaKey = `${uploadKey}.meta.json`;

  await savePrivateObject(
    "imports",
    `${cycleId}/${uploadKey}`,
    fileBuffer,
    format === "csv"
      ? "text/csv"
      : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  );
  await savePrivateObject(
    "imports",
    `${cycleId}/${metaKey}`,
    Buffer.from(JSON.stringify({ fileName, format }), "utf8"),
    "application/json",
  );

  return {
    uploadKey,
    fileName,
    detectedMapping: evaluated.detectedMapping,
    effectiveMapping: evaluated.effectiveMapping,
    headers: evaluated.headers,
    previewRows: evaluated.previewRows,
    rowCount: evaluated.rowCount,
    skippedRows: evaluated.skippedRows,
    errors: evaluated.errors,
    warnings: evaluated.warnings,
  };
}

export async function confirmCommitV2AndRunDiff(
  cycleId: string,
  input:
    | { sample: true }
    | { sample?: false; uploadKey: string; mapping: ColumnMapping },
  session: SessionIdentity,
) {
  const db = await getReadyDb();
  let [cycle] = await db
    .select()
    .from(budgetCycles)
    .where(eq(budgetCycles.id, cycleId))
    .limit(1);

  if (!cycle) {
    throw new SandiraError("NOT_FOUND", "Data anggaran desa tidak ditemukan. Silakan kembali ke beranda lalu pilih desa Anda.");
  }
  assertCycleWriteAccess(session, cycle);

  // Fitur "Lewati ke Diff" pada Mode Sandbox (Bagian 16.3): kunci V1 otomatis bila masih VOTING
  if (cycle.status === "VOTING" && input.sample === true && cycle.sandboxSessionId) {
    await lockCycleCommitV1(cycleId, { ...session, role: "ADMIN" });
    const refreshed = await db
      .select()
      .from(budgetCycles)
      .where(eq(budgetCycles.id, cycleId))
      .limit(1);
    cycle = refreshed[0]!;
  }

  if (cycle.status !== "LOCKED" && cycle.status !== "DIFFED") {
    throw new SandiraError(
      "CYCLE_INVALID_STATUS",
      "Kunci hasil suara warga terlebih dahulu sebelum menyimpan dokumen anggaran akhir.",
    );
  }

  let fileBuffer: Buffer;
  let fileName: string;
  let format: "csv" | "xlsx";
  let mappingToApply: Partial<ColumnMapping> | undefined;
  let storagePath: string;

  if (input.sample === true) {
    let caseSlug = "sukamaju-2026";
    if (cycle.sandboxSessionId) {
      const [sb] = await db
        .select()
        .from(sandboxSessions)
        .where(eq(sandboxSessions.id, cycle.sandboxSessionId))
        .limit(1);
      if (sb?.caseSlug) {
        caseSlug = sb.caseSlug;
      }
    } else {
      const [reg] = await db
        .select()
        .from(regions)
        .where(eq(regions.id, cycle.regionId))
        .limit(1);
      const matchedCase = CASE_STUDIES.find((c) => c.region.name === reg?.name);
      if (matchedCase) {
        caseSlug = matchedCase.slug;
      }
    }

    const caseDef = getCaseStudyBySlug(caseSlug) ?? CASE_STUDIES[0]!;
    const csvString = buildCaseStudyV2Csv(caseDef);
    fileBuffer = Buffer.from(csvString, "utf8");
    fileName = `${caseDef.slug}-sampel-v2.csv`;
    format = "csv";
    // Isi contoh selalu bisa dibuat ulang dari @sandira/seed-data (sidiknya tercatat di fileSha256),
    // jadi tidak perlu disimpan dan simulasi tidak bergantung pada penyimpanan berkas.
    storagePath = `seed-data/${fileName}`;
  } else {
    const cleanKey = input.uploadKey.replace(/[^a-zA-Z0-9._-]/g, "");
    fileBuffer = await readPrivateObject("imports", `${cycleId}/${cleanKey}`);
    let metaName = cleanKey;
    let metaFormat: "csv" | "xlsx" = cleanKey.endsWith(".xlsx") ? "xlsx" : "csv";
    try {
      const metaBuf = await readPrivateObject(
        "imports",
        `${cycleId}/${cleanKey}.meta.json`,
      );
      const parsedMeta = JSON.parse(metaBuf.toString("utf8")) as {
        fileName?: string;
        format?: "csv" | "xlsx";
      };
      if (parsedMeta.fileName) metaName = parsedMeta.fileName;
      if (parsedMeta.format) metaFormat = parsedMeta.format;
    } catch {
      // Gunakan fallback nama kunci
    }
    fileName = metaName;
    format = metaFormat;
    mappingToApply = input.mapping;
    storagePath = `imports/${cycleId}/${cleanKey}`;
  }

  const rawTable =
    format === "csv"
      ? parseCsvToRawTable(fileBuffer)
      : await parseXlsxToRawTable(fileBuffer);
  const evaluated = evaluateImportedTable(rawTable, mappingToApply);

  if (evaluated.errors.length > 0) {
    throw new SandiraError(
      "IMPORT_HAS_ERRORS",
      `Masih ada ${evaluated.errors.length} baris yang perlu diperbaiki pada tabel anggaran. Periksa baris bertanda merah terlebih dahulu.`,
      { errors: evaluated.errors.slice(0, 25) },
    );
  }

  if (evaluated.items.length === 0) {
    throw new SandiraError(
      "IMPORT_FILE_INVALID",
      "File tidak berisi baris anggaran yang dapat diproses.",
    );
  }

  const fileSha256 = sha256Hex(fileBuffer);
  const nextRevision = cycle.v2Revision + 1;

  return await db.transaction(async (tx) => {
    const propsV1 = await tx
      .select()
      .from(proposalsV1)
      .where(eq(proposalsV1.cycleId, cycleId))
      .orderBy(asc(proposalsV1.rankOrder));

    await tx.insert(v2Imports).values({
      cycleId,
      revision: nextRevision,
      fileName,
      storagePath,
      fileSha256,
      rowCount: evaluated.items.length,
      columnMapping: evaluated.effectiveMapping as Record<string, unknown>,
      uploadedBy: session.userId ?? null,
    });

    const insertedV2 = await tx
      .insert(budgetItemsV2)
      .values(
        evaluated.items.map((item) => ({
          cycleId,
          revision: nextRevision,
          sourceRow: item.sourceRow,
          refCode: item.refCode,
          title: item.title,
          category: item.category,
          locationTag: item.locationTag,
          finalBudget: item.finalBudget,
          kind: item.kind,
          fundingSource: item.fundingSource,
          raw: item.raw,
        })),
      )
      .returning();

    const v2Hash = computeV2Hash({
      cycleId,
      revision: nextRevision,
      fileSha256,
      items: insertedV2.map((i) => ({
        row: i.sourceRow,
        refCode: i.refCode,
        title: i.title,
        category: i.category,
        location: i.locationTag,
        budget: i.finalBudget,
        kind: i.kind,
      })),
    });

    await appendAuditEntryInTx(tx, {
      cycleId,
      action: "V2_IMPORTED",
      entityType: "v2_import",
      entityId: `${cycleId}:rev:${nextRevision}`,
      actorRole: session.role,
      actorRef: session.userId ?? null,
      payload: {
        revision: nextRevision,
        fileName,
        v2Hash,
        rowCount: insertedV2.length,
      },
    });

    const computedRows = computePolicyDiff(
      propsV1.map((p) => ({
        id: p.id,
        code: p.code,
        title: p.title,
        description: p.description,
        category: p.category,
        locationTag: p.locationTag,
        estBudget: p.estBudget,
        proposer: p.proposer,
        qvTotalVotes: p.qvTotalVotes,
        qvVoterCount: p.qvVoterCount,
        rankOrder: p.rankOrder,
      })),
      insertedV2.map((i) => ({
        id: i.id,
        sourceRow: i.sourceRow,
        refCode: i.refCode,
        title: i.title,
        category: i.category,
        locationTag: i.locationTag,
        finalBudget: i.finalBudget,
        kind: i.kind,
        fundingSource: i.fundingSource,
      })),
    );

    const summary = computeDiffSummary(propsV1, computedRows);

    const diffAudit = await appendAuditEntryInTx(tx, {
      cycleId,
      action: "DIFF_COMPUTED",
      entityType: "budget_cycle",
      entityId: cycleId,
      actorRole: session.role,
      actorRef: session.userId ?? null,
      payload: {
        revision: nextRevision,
        alignmentScore: summary.alignmentScore,
        counts: summary.counts,
        injectedTotal: summary.injectedTotal,
      },
    });

    await tx.insert(diffResults).values(
      computedRows.map((row) => ({
        cycleId,
        v2Revision: nextRevision,
        v1Id: row.v1Id,
        v2Id: row.v2Id,
        diffStatus: row.diffStatus,
        matchMethod: row.matchMethod,
        matchConfidence: row.matchConfidence,
        reviewState: row.reviewState,
        budgetV1: row.budgetV1,
        budgetV2: row.budgetV2,
        budgetDelta: row.budgetDelta,
        deltaPct: row.deltaPct !== null ? row.deltaPct.toFixed(2) : null,
        auditHash: diffAudit.hash,
      })),
    );

    await tx
      .update(budgetCycles)
      .set({
        status: "DIFFED",
        v2Hash,
        v2Revision: nextRevision,
        alignmentScore: summary.alignmentScore.toFixed(2),
      })
      .where(eq(budgetCycles.id, cycleId));

    return {
      revision: nextRevision,
      v2Hash,
      rowsImported: insertedV2.length,
      diffSummary: {
        ...summary.counts,
        pendingReview: summary.pendingReview,
        alignmentScore: summary.alignmentScore,
        injectedTotal: summary.injectedTotal,
      },
    };
  });
}

export async function getCyclePolicyDiffView(
  cycleId: string,
  filters: {
    revision?: number;
    status?: string;
    q?: string;
  } = {},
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

  if (cycle.v2Revision < 1) {
    return {
      revision: 0,
      availableRevisions: [] as number[],
      cycleStatus: cycle.status,
      v1Hash: cycle.v1Hash,
      v2Hash: null,
      summary: null,
      alignmentVotes: null,
      categoryBreakdown: [],
      rows: [] as DiffRowViewDto[],
    };
  }

  const targetRevision = filters.revision ?? cycle.v2Revision;

  const importRevs = await db
    .select({ revision: v2Imports.revision })
    .from(v2Imports)
    .where(eq(v2Imports.cycleId, cycleId))
    .orderBy(desc(v2Imports.revision));

  const propsV1 = await db
    .select()
    .from(proposalsV1)
    .where(eq(proposalsV1.cycleId, cycleId))
    .orderBy(asc(proposalsV1.rankOrder));

  const itemsV2 = await db
    .select()
    .from(budgetItemsV2)
    .where(
      and(
        eq(budgetItemsV2.cycleId, cycleId),
        eq(budgetItemsV2.revision, targetRevision),
      ),
    )
    .orderBy(asc(budgetItemsV2.sourceRow));

  const diffRowsDb = await db
    .select()
    .from(diffResults)
    .where(
      and(
        eq(diffResults.cycleId, cycleId),
        eq(diffResults.v2Revision, targetRevision),
      ),
    );

  const staffRows = await db
    .select({ id: users.id, name: users.name })
    .from(users);
  const staffMap = new Map(staffRows.map((u) => [u.id, u.name]));

  const allClarifications =
    diffRowsDb.length > 0
      ? await db.select().from(clarifications)
      : [];

  const openClarifCountByDiff = new Map<string, number>();
  for (const cl of allClarifications) {
    if (cl.status === "OPEN") {
      openClarifCountByDiff.set(
        cl.diffId,
        (openClarifCountByDiff.get(cl.diffId) ?? 0) + 1,
      );
    }
  }

  const v1Map = new Map(propsV1.map((p, idx) => [p.id, { ...p, effectiveRank: p.rankOrder ?? idx + 1 }]));
  const v2Map = new Map(itemsV2.map((i) => [i.id, i]));

  const scoreRows = diffRowsDb.map((d) => ({
    v1Id: d.v1Id,
    v2Id: d.v2Id,
    diffStatus: d.diffStatus,
    matchMethod: d.matchMethod,
    matchConfidence: d.matchConfidence,
    reviewState: d.reviewState,
    budgetV1: d.budgetV1,
    budgetV2: d.budgetV2,
    budgetDelta: d.budgetDelta,
    deltaPct: d.deltaPct !== null ? Number(d.deltaPct) : null,
    reasonTag: d.reasonTag,
  }));
  const summary = computeDiffSummary(propsV1, scoreRows);

  const mappedRows: DiffRowViewDto[] = diffRowsDb.map((d) => {
    const v1 = d.v1Id ? v1Map.get(d.v1Id) ?? null : null;
    const v2 = d.v2Id ? v2Map.get(d.v2Id) ?? null : null;

    return {
      id: d.id,
      status: d.diffStatus,
      confidence: d.matchConfidence,
      matchMethod: d.matchMethod,
      reviewState: d.reviewState,
      v1: v1
        ? {
            id: v1.id,
            code: v1.code,
            rank: v1.effectiveRank,
            title: v1.title,
            category: v1.category,
            location: v1.locationTag,
            budget: v1.estBudget,
            votes: v1.qvTotalVotes,
            voterCount: v1.qvVoterCount,
          }
        : null,
      v2: v2
        ? {
            id: v2.id,
            sourceRow: v2.sourceRow,
            refCode: v2.refCode,
            title: v2.title,
            category: v2.category,
            location: v2.locationTag,
            budget: v2.finalBudget,
            kind: v2.kind,
            fundingSource: v2.fundingSource,
          }
        : null,
      delta: d.budgetDelta,
      deltaPct: d.deltaPct !== null ? Number(d.deltaPct) : null,
      reason: d.reasonTag
        ? {
            tag: d.reasonTag,
            note: d.reasonNote ?? "",
            link: d.reasonLink ?? null,
            version: d.reasonVersion,
            updatedAt: d.reasonAt?.toISOString() ?? null,
            updatedByName: d.reasonBy ? staffMap.get(d.reasonBy) ?? "Perangkat Desa" : "Perangkat Desa",
          }
        : null,
      auditHash: d.auditHash,
      clarificationsOpen: openClarifCountByDiff.get(d.id) ?? 0,
    };
  });

  // Urutan baris sesuai Bagian 10.3: V1 rank menaik -> INJECTED nominal terbesar -> OUT_OF_SCOPE sourceRow menaik
  mappedRows.sort((a, b) => {
    const groupOrder = (r: DiffRowViewDto) => {
      if (r.v1) return 1;
      if (r.status === "INJECTED") return 2;
      return 3;
    };
    const ga = groupOrder(a);
    const gb = groupOrder(b);
    if (ga !== gb) return ga - gb;

    if (ga === 1) {
      return (a.v1?.rank ?? 999) - (b.v1?.rank ?? 999);
    }
    if (ga === 2) {
      return (b.v2?.budget ?? 0) - (a.v2?.budget ?? 0);
    }
    return (a.v2?.sourceRow ?? 0) - (b.v2?.sourceRow ?? 0);
  });

  // Distribusi anggaran per kategori V1 vs V2 (hanya pos USULAN pada V2 agar sebanding dengan usulan V1)
  const categoryBreakdown = CATEGORIES.map((cat: Category) => {
    const budgetV1 = propsV1
      .filter((p) => p.category === cat)
      .reduce((sum, p) => sum + p.estBudget, 0);
    const budgetV2 = itemsV2
      .filter((i) => i.category === cat && i.kind === "USULAN")
      .reduce((sum, i) => sum + i.finalBudget, 0);
    return {
      category: cat,
      label: CATEGORY_LABELS[cat],
      budgetV1,
      budgetV2,
    };
  }).filter((item) => item.budgetV1 > 0 || item.budgetV2 > 0);

  let filteredRows = mappedRows;
  if (filters.status && filters.status !== "ALL") {
    if (filters.status === "PENDING_REVIEW") {
      filteredRows = filteredRows.filter((r) => r.reviewState === "PENDING");
    } else if (filters.status === "MISSING_REASON") {
      filteredRows = filteredRows.filter(
        (r) => requiresOfficialReason(r.status) && r.reason === null,
      );
    } else {
      filteredRows = filteredRows.filter(
        (r) => r.status === (filters.status as DiffStatus),
      );
    }
  }

  if (filters.q && filters.q.trim().length > 0) {
    const q = filters.q.trim().toLowerCase();
    filteredRows = filteredRows.filter(
      (r) =>
        r.v1?.title.toLowerCase().includes(q) ||
        r.v1?.code.toLowerCase().includes(q) ||
        r.v2?.title.toLowerCase().includes(q) ||
        r.v1?.location.toLowerCase().includes(q) ||
        r.v2?.location.toLowerCase().includes(q),
    );
  }

  return {
    revision: targetRevision,
    availableRevisions: importRevs.map((r) => r.revision),
    cycleStatus: cycle.status,
    v1Hash: cycle.v1Hash,
    v2Hash: cycle.v2Hash,
    summary,
    // Di luar `summary` karena isi `summary` ikut disegel dalam hash Berita Acara.
    alignmentVotes: computeAlignmentVotes(propsV1, scoreRows),
    categoryBreakdown,
    rows: filteredRows,
  };
}

export async function exportPolicyDiffCsv(
  cycleId: string,
  revision?: number,
): Promise<string> {
  const view = await getCyclePolicyDiffView(cycleId, { revision });
  return serializeSafeCsv(
    [
      "status_diff",
      "peringkat_v1",
      "kode_v1",
      "judul_v1",
      "lokasi_v1",
      "pagu_v1_rp",
      "suara_qv",
      "judul_v2",
      "lokasi_v2",
      "pagu_v2_rp",
      "selisih_rp",
      "selisih_persen",
      "keyakinan_cocok",
      "kategori_alasan",
      "catatan_alasan",
      "tautan_berita_acara",
    ],
    view.rows.map((r) => [
      DIFF_STATUS_LABELS[r.status],
      r.v1?.rank ?? "",
      r.v1?.code ?? "",
      r.v1?.title ?? "",
      r.v1?.location ?? "",
      r.v1?.budget ?? "",
      r.v1?.votes ?? "",
      r.v2?.title ?? "",
      r.v2?.location ?? "",
      r.v2?.budget ?? "",
      r.delta ?? "",
      r.deltaPct ?? "",
      r.confidence !== null ? `${Math.round(r.confidence * 100)}%` : "",
      r.reason ? REASON_TAG_LABELS[r.reason.tag] : requiresOfficialReason(r.status) ? "Belum Ada Alasan Resmi" : "",
      r.reason?.note ?? "",
      r.reason?.link ?? "",
    ]),
  );
}

async function recomputeAndSaveAlignmentScoreInTx(
  tx: Awaited<ReturnType<typeof getReadyDb>>,
  cycleId: string,
  revision: number,
) {
  const propsV1 = await tx
    .select()
    .from(proposalsV1)
    .where(eq(proposalsV1.cycleId, cycleId));

  const currentDiffs = await tx
    .select()
    .from(diffResults)
    .where(
      and(
        eq(diffResults.cycleId, cycleId),
        eq(diffResults.v2Revision, revision),
      ),
    );

  const summary = computeDiffSummary(
    propsV1,
    currentDiffs.map((d) => ({
      v1Id: d.v1Id,
      v2Id: d.v2Id,
      diffStatus: d.diffStatus,
      matchMethod: d.matchMethod,
      matchConfidence: d.matchConfidence,
      reviewState: d.reviewState,
      budgetV1: d.budgetV1,
      budgetV2: d.budgetV2,
      budgetDelta: d.budgetDelta,
      deltaPct: d.deltaPct !== null ? Number(d.deltaPct) : null,
      reasonTag: d.reasonTag,
    })),
  );

  await tx
    .update(budgetCycles)
    .set({ alignmentScore: summary.alignmentScore.toFixed(2) })
    .where(eq(budgetCycles.id, cycleId));

  return summary;
}

export async function reviewPendingDiffMatch(
  diffId: string,
  decision: "CONFIRM" | "REJECT",
  session: SessionIdentity,
) {
  const db = await getReadyDb();
  const [diffRow] = await db
    .select()
    .from(diffResults)
    .where(eq(diffResults.id, diffId))
    .limit(1);

  if (!diffRow) {
    throw new SandiraError("NOT_FOUND", "Baris perbandingan tidak ditemukan.");
  }

  const [cycle] = await db
    .select()
    .from(budgetCycles)
    .where(eq(budgetCycles.id, diffRow.cycleId))
    .limit(1);

  if (!cycle) {
    throw new SandiraError("NOT_FOUND", "Data anggaran desa tidak ditemukan. Silakan kembali ke beranda lalu pilih desa Anda.");
  }
  assertCycleWriteAccess(session, cycle);

  if (cycle.status !== "DIFFED") {
    throw new SandiraError(
      "CYCLE_INVALID_STATUS",
      "Pemeriksaan kesamaan kegiatan hanya bisa dilakukan sebelum Berita Acara diterbitkan.",
    );
  }

  if (!diffRow.v1Id || !diffRow.v2Id) {
    throw new SandiraError(
      "DIFF_ROW_NOT_ELIGIBLE",
      "Hanya kegiatan yang terhubung antara usulan warga dan anggaran desa yang dapat diperiksa di bagian ini.",
    );
  }

  return await db.transaction(async (tx) => {
    if (decision === "CONFIRM") {
      const audit = await appendAuditEntryInTx(tx, {
        cycleId: cycle.id,
        action: "MATCH_CONFIRMED",
        entityType: "diff_result",
        entityId: diffRow.id,
        actorRole: session.role,
        actorRef: session.userId ?? null,
        payload: {
          diffId: diffRow.id,
          v1Id: diffRow.v1Id,
          v2Id: diffRow.v2Id,
          confidence: diffRow.matchConfidence,
        },
      });

      await tx
        .update(diffResults)
        .set({
          reviewState: "CONFIRMED",
          auditHash: audit.hash,
        })
        .where(eq(diffResults.id, diffRow.id));

      const summary = await recomputeAndSaveAlignmentScoreInTx(
        tx,
        cycle.id,
        diffRow.v2Revision,
      );

      return {
        decision: "CONFIRM" as const,
        auditHash: audit.hash,
        alignmentScore: summary.alignmentScore,
      };
    }

    const [v2Item] = await tx
      .select()
      .from(budgetItemsV2)
      .where(eq(budgetItemsV2.id, diffRow.v2Id!))
      .limit(1);

    const [droppedSplit, v2Split] = splitRejectedPair(
      {
        v1Id: diffRow.v1Id,
        v2Id: diffRow.v2Id,
        diffStatus: diffRow.diffStatus,
        matchMethod: diffRow.matchMethod,
        matchConfidence: diffRow.matchConfidence,
        reviewState: diffRow.reviewState,
        budgetV1: diffRow.budgetV1,
        budgetV2: diffRow.budgetV2,
        budgetDelta: diffRow.budgetDelta,
        deltaPct: diffRow.deltaPct !== null ? Number(diffRow.deltaPct) : null,
      },
      v2Item?.kind ?? "USULAN",
    );

    const audit = await appendAuditEntryInTx(tx, {
      cycleId: cycle.id,
      action: "MATCH_REJECTED",
      entityType: "diff_result",
      entityId: diffRow.id,
      actorRole: session.role,
      actorRef: session.userId ?? null,
      payload: {
        originalDiffId: diffRow.id,
        v1Id: diffRow.v1Id,
        v2Id: diffRow.v2Id,
      },
    });

    await tx.delete(diffResults).where(eq(diffResults.id, diffRow.id));

    await tx.insert(diffResults).values([
      {
        cycleId: cycle.id,
        v2Revision: diffRow.v2Revision,
        v1Id: droppedSplit.v1Id,
        v2Id: null,
        diffStatus: droppedSplit.diffStatus,
        matchMethod: droppedSplit.matchMethod,
        matchConfidence: null,
        reviewState: "REJECTED",
        budgetV1: droppedSplit.budgetV1,
        budgetV2: null,
        budgetDelta: null,
        deltaPct: null,
        auditHash: audit.hash,
      },
      {
        cycleId: cycle.id,
        v2Revision: diffRow.v2Revision,
        v1Id: null,
        v2Id: v2Split.v2Id,
        diffStatus: v2Split.diffStatus,
        matchMethod: v2Split.matchMethod,
        matchConfidence: null,
        reviewState: "REJECTED",
        budgetV1: null,
        budgetV2: v2Split.budgetV2,
        budgetDelta: null,
        deltaPct: null,
        auditHash: audit.hash,
      },
    ]);

    const summary = await recomputeAndSaveAlignmentScoreInTx(
      tx,
      cycle.id,
      diffRow.v2Revision,
    );

    return {
      decision: "REJECT" as const,
      auditHash: audit.hash,
      alignmentScore: summary.alignmentScore,
    };
  });
}

export async function matchDroppedAndInjectedManually(
  cycleId: string,
  droppedDiffId: string,
  injectedDiffId: string,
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

  if (cycle.status !== "DIFFED") {
    throw new SandiraError(
      "CYCLE_INVALID_STATUS",
      "Pemasangan kegiatan hanya bisa dilakukan sebelum Berita Acara diterbitkan.",
    );
  }

  const [droppedRow] = await db
    .select()
    .from(diffResults)
    .where(eq(diffResults.id, droppedDiffId))
    .limit(1);

  const [injectedRow] = await db
    .select()
    .from(diffResults)
    .where(eq(diffResults.id, injectedDiffId))
    .limit(1);

  if (
    !droppedRow ||
    !injectedRow ||
    droppedRow.cycleId !== cycleId ||
    injectedRow.cycleId !== cycleId ||
    droppedRow.v2Revision !== injectedRow.v2Revision ||
    droppedRow.diffStatus !== "DROPPED" ||
    injectedRow.diffStatus !== "INJECTED"
  ) {
    throw new SandiraError(
      "DIFF_ROW_NOT_ELIGIBLE",
      "Pilih satu usulan warga yang dicoret dan satu kegiatan tambahan baru pada versi anggaran yang sama.",
    );
  }

  const paired = pairRowsManually(
    { v1Id: droppedRow.v1Id, budgetV1: droppedRow.budgetV1 },
    { v2Id: injectedRow.v2Id, budgetV2: injectedRow.budgetV2 },
  );

  return await db.transaction(async (tx) => {
    const audit = await appendAuditEntryInTx(tx, {
      cycleId,
      action: "MATCH_MANUAL",
      entityType: "diff_result",
      entityId: `${droppedDiffId}+${injectedDiffId}`,
      actorRole: session.role,
      actorRef: session.userId ?? null,
      payload: {
        v1Id: paired.v1Id,
        v2Id: paired.v2Id,
        resultingStatus: paired.diffStatus,
      },
    });

    await tx.delete(diffResults).where(eq(diffResults.id, droppedDiffId));
    await tx.delete(diffResults).where(eq(diffResults.id, injectedDiffId));

    const [created] = await tx
      .insert(diffResults)
      .values({
        cycleId,
        v2Revision: droppedRow.v2Revision,
        v1Id: paired.v1Id,
        v2Id: paired.v2Id,
        diffStatus: paired.diffStatus,
        matchMethod: "MANUAL",
        matchConfidence: 1.0,
        reviewState: "CONFIRMED",
        budgetV1: paired.budgetV1,
        budgetV2: paired.budgetV2,
        budgetDelta: paired.budgetDelta,
        deltaPct: paired.deltaPct !== null ? paired.deltaPct.toFixed(2) : null,
        auditHash: audit.hash,
      })
      .returning();

    const summary = await recomputeAndSaveAlignmentScoreInTx(
      tx,
      cycleId,
      droppedRow.v2Revision,
    );

    return {
      diffId: created!.id,
      status: paired.diffStatus,
      auditHash: audit.hash,
      alignmentScore: summary.alignmentScore,
    };
  });
}

export async function saveDiffCommitReason(
  diffId: string,
  input: {
    reasonTag: ReasonTag;
    note: string;
    link?: string | null;
  },
  session: SessionIdentity,
) {
  const db = await getReadyDb();
  const [diffRow] = await db
    .select()
    .from(diffResults)
    .where(eq(diffResults.id, diffId))
    .limit(1);

  if (!diffRow) {
    throw new SandiraError("NOT_FOUND", "Baris perbandingan tidak ditemukan.");
  }

  const [cycle] = await db
    .select()
    .from(budgetCycles)
    .where(eq(budgetCycles.id, diffRow.cycleId))
    .limit(1);

  if (!cycle) {
    throw new SandiraError("NOT_FOUND", "Data anggaran desa tidak ditemukan. Silakan kembali ke beranda lalu pilih desa Anda.");
  }
  assertCycleWriteAccess(session, cycle);

  if (cycle.status !== "DIFFED") {
    throw new SandiraError(
      "CYCLE_INVALID_STATUS",
      "Penjelasan perubahan hanya bisa diisi atau diperbarui sebelum Berita Acara resmi diterbitkan.",
    );
  }

  if (!requiresOfficialReason(diffRow.diffStatus)) {
    throw new SandiraError(
      "DIFF_ROW_NOT_ELIGIBLE",
      "Kegiatan yang disetujui penuh atau kegiatan rutin desa tidak memerlukan penjelasan perubahan.",
    );
  }

  const nextVersion = diffRow.reasonVersion + 1;

  return await db.transaction(async (tx) => {
    const audit = await appendAuditEntryInTx(tx, {
      cycleId: cycle.id,
      action: "REASON_SET",
      entityType: "diff_result",
      entityId: diffRow.id,
      actorRole: session.role,
      actorRef: session.userId ?? null,
      payload: {
        diffId: diffRow.id,
        version: nextVersion,
        reasonTag: input.reasonTag,
        note: input.note.trim(),
        link: input.link ?? null,
        previousVersion: diffRow.reasonVersion > 0 ? diffRow.reasonVersion : null,
      },
    });

    await tx
      .update(diffResults)
      .set({
        reasonTag: input.reasonTag,
        reasonNote: input.note.trim(),
        reasonLink: input.link ?? null,
        reasonVersion: nextVersion,
        reasonBy: session.userId ?? null,
        reasonAt: audit.createdAt,
        auditHash: audit.hash,
      })
      .where(eq(diffResults.id, diffRow.id));

    return {
      reasonVersion: nextVersion,
      auditHash: audit.hash,
      auditSeq: audit.seq,
    };
  });
}

export async function getDiffHistoryAndClarifications(diffId: string) {
  const db = await getReadyDb();
  const [diffRow] = await db
    .select()
    .from(diffResults)
    .where(eq(diffResults.id, diffId))
    .limit(1);

  if (!diffRow) {
    throw new SandiraError("NOT_FOUND", "Baris perbandingan tidak ditemukan.");
  }

  const historyLogs = await db
    .select()
    .from(auditLog)
    .where(
      and(
        eq(auditLog.cycleId, diffRow.cycleId),
        eq(auditLog.entityId, diffId),
      ),
    )
    .orderBy(desc(auditLog.seq));

  const clarifs = await db
    .select()
    .from(clarifications)
    .where(eq(clarifications.diffId, diffId))
    .orderBy(asc(clarifications.createdAt));

  return {
    diffId,
    history: historyLogs.map((h) => ({
      seq: h.seq,
      action: h.action,
      actorRole: h.actorRole,
      payload: h.payload,
      hash: h.hash,
      createdAt: h.createdAt.toISOString(),
    })),
    clarifications: clarifs.map((c) => ({
      id: c.id,
      diffId: c.diffId,
      askerRole: c.askerRole,
      question: c.question,
      answer: c.answer,
      status: c.status,
      createdAt: c.createdAt.toISOString(),
      answeredAt: c.answeredAt?.toISOString() ?? null,
    })),
  };
}

export async function submitDiffClarification(
  diffId: string,
  question: string,
  session: SessionIdentity,
) {
  const db = await getReadyDb();
  const [diffRow] = await db
    .select()
    .from(diffResults)
    .where(eq(diffResults.id, diffId))
    .limit(1);

  if (!diffRow) {
    throw new SandiraError("NOT_FOUND", "Baris perbandingan tidak ditemukan.");
  }

  const [cycle] = await db
    .select()
    .from(budgetCycles)
    .where(eq(budgetCycles.id, diffRow.cycleId))
    .limit(1);

  if (!cycle) {
    throw new SandiraError("NOT_FOUND", "Data anggaran desa tidak ditemukan. Silakan kembali ke beranda lalu pilih desa Anda.");
  }
  assertCycleWriteAccess(session, cycle);

  if (cycle.status !== "DIFFED") {
    throw new SandiraError(
      "CYCLE_INVALID_STATUS",
      "Pertanyaan baru hanya dapat dikirim saat tahap pemeriksaan perbandingan anggaran berlangsung.",
    );
  }

  return await db.transaction(async (tx) => {
    const [created] = await tx
      .insert(clarifications)
      .values({
        diffId,
        askerRole: session.role,
        askerRef: session.userId ?? session.voterTokenHash?.slice(0, 16) ?? null,
        question: question.trim(),
        status: "OPEN",
      })
      .returning();

    await appendAuditEntryInTx(tx, {
      cycleId: cycle.id,
      action: "CLARIFICATION_ASKED",
      entityType: "clarification",
      entityId: diffId,
      actorRole: session.role,
      payload: {
        clarificationId: created!.id,
        diffId,
        question: question.trim(),
      },
    });

    return {
      id: created!.id,
      diffId: created!.diffId,
      askerRole: created!.askerRole,
      question: created!.question,
      answer: null,
      status: created!.status,
      createdAt: created!.createdAt.toISOString(),
      answeredAt: null,
    };
  });
}

export async function replyToClarification(
  clarificationId: string,
  input: { answer?: string; status: "OPEN" | "ANSWERED" | "CLOSED" },
  session: SessionIdentity,
) {
  const db = await getReadyDb();
  const [existing] = await db
    .select()
    .from(clarifications)
    .where(eq(clarifications.id, clarificationId))
    .limit(1);

  if (!existing) {
    throw new SandiraError("NOT_FOUND", "Permintaan klarifikasi tidak ditemukan.");
  }

  const [diffRow] = await db
    .select()
    .from(diffResults)
    .where(eq(diffResults.id, existing.diffId))
    .limit(1);

  if (!diffRow) {
    throw new SandiraError("NOT_FOUND", "Baris perbandingan tidak ditemukan.");
  }

  const [cycle] = await db
    .select()
    .from(budgetCycles)
    .where(eq(budgetCycles.id, diffRow.cycleId))
    .limit(1);

  if (!cycle) {
    throw new SandiraError("NOT_FOUND", "Data anggaran desa tidak ditemukan. Silakan kembali ke beranda lalu pilih desa Anda.");
  }
  assertCycleWriteAccess(session, cycle);

  const answeredAt = new Date();

  return await db.transaction(async (tx) => {
    const [updated] = await tx
      .update(clarifications)
      .set({
        answer: input.answer?.trim() ?? existing.answer,
        answeredBy: session.userId ?? null,
        status: input.status,
        answeredAt,
      })
      .where(eq(clarifications.id, clarificationId))
      .returning();

    await appendAuditEntryInTx(tx, {
      cycleId: cycle.id,
      action: "CLARIFICATION_ANSWERED",
      entityType: "clarification",
      entityId: existing.diffId,
      actorRole: session.role,
      actorRef: session.userId ?? null,
      payload: {
        clarificationId,
        diffId: existing.diffId,
        status: input.status,
      },
    });

    return {
      id: updated!.id,
      diffId: updated!.diffId,
      askerRole: updated!.askerRole,
      question: updated!.question,
      answer: updated!.answer,
      status: updated!.status,
      createdAt: updated!.createdAt.toISOString(),
      answeredAt: updated!.answeredAt?.toISOString() ?? null,
    };
  });
}
