import { randomUUID } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import bcrypt from "bcryptjs";
import ExcelJS from "exceljs";
import {
  CREDIT_QUOTA,
  GENESIS_HASH,
  type AppRole,
  type AuditAction,
  type DiffRowViewDto,
  type StoredReportPayload,
} from "@sandira/shared";
import {
  computeAuditEntryHash,
  computeDiffSummary,
  computePolicyDiff,
  computeReceiptHash,
  computeReportHash,
  computeV1Hash,
  computeV2Hash,
  formatVoterToken,
  generateRawVoterToken,
  hashVoterToken,
  rankProposals,
  requiresOfficialReason,
  sha256Hex,
} from "@sandira/engine";
import {
  and,
  auditLog,
  ballotSubmissions,
  budgetCycles,
  budgetItemsV2,
  diffResults,
  eq,
  isNull,
  proposalsV1,
  regions,
  reports,
  sandboxSessions,
  users,
  v2Imports,
  voterTokens,
  type SandiraDatabase,
} from "@sandira/db";
import {
  CASE_STUDIES,
  DEMO_STAFF_ACCOUNTS,
  DEMO_VOTER_TOKENS,
  buildCaseStudyV2Csv,
  getCaseStudyBySlug,
  type CaseStudyDefinition,
} from "./cases";

const DEFAULT_DEV_PEPPER = "sandira-dev-voter-token-pepper-32bytes-minimum";

/**
 * Aturan sama dengan apps/web/lib/env.ts: pepper dari env hanya dipakai bila >= 32 karakter dan
 * bukan placeholder. Bila env diisi tetapi tidak sah, seed ditolak agar hash token tidak berbeda
 * dengan yang dihitung aplikasi web (kode kartu demo jadi tidak bisa dipakai masuk).
 */
function resolvePepperFromEnv(): string {
  const raw = process.env.VOTER_TOKEN_PEPPER?.trim();
  if (!raw) return DEFAULT_DEV_PEPPER;
  if (raw.includes("replace-with") || raw.length < 32) {
    throw new Error(
      "VOTER_TOKEN_PEPPER masih placeholder atau kurang dari 32 karakter. Isi dengan nilai acak (openssl rand -base64 48) atau kosongkan untuk pengembangan lokal.",
    );
  }
  return raw;
}

export interface InstantiateCaseResult {
  regionId: string;
  cycleId: string;
  sandboxSessionId: string | null;
  demoVoterToken: string;
  demoVoterTokenHash: string;
  status: "VOTING" | "DIFFED" | "PUBLISHED";
  v1Hash: string | null;
  v2Hash: string | null;
  alignmentScore: number | null;
}

interface AuditStamp {
  hash: string;
  createdAt: Date;
}

type AppendAudit = (
  action: AuditAction,
  entityType: string,
  entityId: string,
  actorRole: AppRole,
  payload: Record<string, unknown>,
) => Promise<AuditStamp>;

/**
 * Menginstansiasi satu studi kasus (baik untuk seed data utama maupun sesi sandbox 1-klik terisolasi)
 * dalam satu transaksi PostgreSQL sambil mematuhi seluruh trigger status & rantai hash audit.
 */
export async function instantiateCaseStudy(
  db: SandiraDatabase,
  options: {
    slug: CaseStudyDefinition["slug"];
    targetStage: "VOTING" | "DIFFED" | "PUBLISHED";
    isSandbox: boolean;
    pepper?: string;
    createdByUserId?: string | null;
  },
): Promise<InstantiateCaseResult> {
  const caseDef = getCaseStudyBySlug(options.slug);
  if (!caseDef) {
    throw new Error(`Studi kasus "${options.slug}" tidak ditemukan.`);
  }

  const pepper = options.pepper || resolvePepperFromEnv();

  return await db.transaction(async (tx) => {
    let sandboxSessionId: string | null = null;
    if (options.isSandbox) {
      const [session] = await tx
        .insert(sandboxSessions)
        .values({
          caseSlug: caseDef.slug,
          expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
        })
        .returning();
      sandboxSessionId = session!.id;
    }

    const [region] = await tx
      .insert(regions)
      .values({
        name: caseDef.region.name,
        type: caseDef.region.type,
        district: caseDef.region.district,
        regency: caseDef.region.regency,
        ceilingBudget: caseDef.region.ceilingBudget,
        isSandbox: options.isSandbox,
      })
      .returning();

    const now = new Date();
    const votingOpensAt = new Date(now.getTime() - 2 * 24 * 3600_000);
    const votingClosesAt = new Date(now.getTime() + 5 * 24 * 3600_000);

    // 1. Buat siklus dalam status DRAFT terlebih dahulu
    const [cycle] = await tx
      .insert(budgetCycles)
      .values({
        regionId: region!.id,
        year: caseDef.year,
        status: "DRAFT",
        creditQuota: CREDIT_QUOTA,
        votingOpensAt,
        votingClosesAt,
        sandboxSessionId,
        createdBy: options.createdByUserId ?? null,
      })
      .returning();

    const cycleId = cycle!.id;
    let auditSeq = 0;
    let prevHash = GENESIS_HASH;

    const appendAudit: AppendAudit = async (action, entityType, entityId, actorRole, payload) => {
      auditSeq += 1;
      const createdAtDate = new Date(now.getTime() + auditSeq * 1000);
      const createdAtIso = createdAtDate.toISOString();
      const hash = computeAuditEntryHash(prevHash, {
        seq: auditSeq,
        cycleId,
        action,
        entityType,
        entityId,
        actorRole,
        payload,
        createdAt: createdAtIso,
      });

      await tx.insert(auditLog).values({
        cycleId,
        seq: auditSeq,
        action,
        entityType,
        entityId,
        actorRole,
        payload,
        prevHash,
        hash,
        createdAt: createdAtDate,
      });

      prevHash = hash;
      return { hash, createdAt: createdAtDate };
    };

    await appendAudit("CYCLE_CREATED", "budget_cycle", cycleId, "ADMIN", {
      regionName: caseDef.region.name,
      year: caseDef.year,
      isSandbox: options.isSandbox,
    });

    // 2. Masukkan seluruh usulan V1 saat masih DRAFT
    const insertedProposals = await tx
      .insert(proposalsV1)
      .values(
        caseDef.proposalsV1.map((p) => ({
          cycleId,
          code: p.code,
          title: p.title,
          description: p.description,
          category: p.category,
          locationTag: p.locationTag,
          estBudget: p.estBudget,
          proposer: p.proposer,
          qvTotalVotes: 0,
          qvVoterCount: 0,
        })),
      )
      .returning();

    // 3. Bangkitkan token pemilih (token tetap untuk non-sandbox, token unik untuk sesi sandbox agar tidak bentrok UNIQUE token_hash)
    const rawDemoTokens = options.isSandbox
      ? [generateRawVoterToken(), generateRawVoterToken()]
      : [...DEMO_VOTER_TOKENS[caseDef.slug]];

    const formattedFirstToken = formatVoterToken(rawDemoTokens[0]!);
    const firstTokenHash = hashVoterToken(formattedFirstToken, pepper);

    await tx.insert(voterTokens).values(
      rawDemoTokens.map((t, idx) => ({
        cycleId,
        tokenHash: hashVoterToken(t, pepper),
        label: `RW0${idx + 1}-00${idx + 1}`,
      })),
    );

    // 4. Buka voting (DRAFT -> VOTING) lalu isi agregat suara studi kasus
    await tx
      .update(budgetCycles)
      .set({ status: "VOTING" })
      .where(eq(budgetCycles.id, cycleId));

    await appendAudit("VOTING_OPENED", "budget_cycle", cycleId, "ADMIN", {
      proposalCount: insertedProposals.length,
    });

    const ranked = rankProposals(
      insertedProposals.map((dbProp) => {
        const def = caseDef.proposalsV1.find((p) => p.code === dbProp.code)!;
        return {
          ...dbProp,
          qvTotalVotes: def.qvTotalVotes,
          qvVoterCount: def.qvVoterCount,
        };
      }),
    );

    for (const r of ranked) {
      await tx
        .update(proposalsV1)
        .set({
          qvTotalVotes: r.qvTotalVotes,
          qvVoterCount: r.qvVoterCount,
          rankOrder: options.targetStage === "VOTING" ? null : r.rankOrder,
        })
        .where(eq(proposalsV1.id, r.id));
    }

    // Simpan ringkasan bukti suara agregat awal agar ballotCount & receipt check terisi realistis
    const syntheticVoterHash = sha256Hex(`aggregate-seed:${cycleId}`);
    const syntheticSubmittedAt = new Date(now.getTime() + 1500);
    const syntheticReceipt = computeReceiptHash({
      cycleId,
      voterTokenHash: syntheticVoterHash,
      allocations: ranked.slice(0, 3).map((p, i) => ({ code: p.code, votes: 6 - i })),
      submittedAt: syntheticSubmittedAt.toISOString(),
    });

    await tx.insert(ballotSubmissions).values({
      cycleId,
      voterTokenHash: syntheticVoterHash,
      receiptHash: syntheticReceipt,
      totalCredits: 77,
      submittedAt: syntheticSubmittedAt,
    });

    await appendAudit("BALLOT_SUBMITTED", "ballot_submission", syntheticReceipt, "WARGA", {
      receiptHash: syntheticReceipt,
    });

    if (options.targetStage === "VOTING") {
      return {
        regionId: region!.id,
        cycleId,
        sandboxSessionId,
        demoVoterToken: formattedFirstToken,
        demoVoterTokenHash: firstTokenHash,
        status: "VOTING",
        v1Hash: null,
        v2Hash: null,
        alignmentScore: null,
      };
    }

    // 5. Kunci Commit V1 (VOTING -> LOCKED)
    const lockedAt = new Date(now.getTime() + 10_000);
    const v1Hash = computeV1Hash({
      cycleId,
      region: caseDef.region.name,
      year: caseDef.year,
      lockedAt: lockedAt.toISOString(),
      creditQuota: CREDIT_QUOTA,
      ballotCount: caseDef.simulatedBallotCount,
      proposals: ranked.map((p) => ({
        code: p.code,
        title: p.title,
        category: p.category,
        location: p.locationTag,
        estBudget: p.estBudget,
        totalVotes: p.qvTotalVotes,
        voterCount: p.qvVoterCount,
        rank: p.rankOrder,
      })),
      receipts: [syntheticReceipt],
    });

    await tx
      .update(budgetCycles)
      .set({
        status: "LOCKED",
        v1Hash,
        v1LockedAt: lockedAt,
      })
      .where(eq(budgetCycles.id, cycleId));

    await appendAudit("V1_LOCKED", "budget_cycle", cycleId, "ADMIN", {
      v1Hash,
      proposalCount: ranked.length,
      ballotCount: caseDef.simulatedBallotCount,
    });

    // 6. Impor Commit V2 & jalankan mesin Policy Diff (LOCKED -> DIFFED)
    const csvContent = buildCaseStudyV2Csv(caseDef);
    const fileSha256 = sha256Hex(csvContent);
    const revision = 1;

    await tx.insert(v2Imports).values({
      cycleId,
      revision,
      fileName: `${caseDef.slug}-apbdes-v2.csv`,
      storagePath: `imports/${cycleId}/rev-1-${caseDef.slug}.csv`,
      fileSha256,
      rowCount: caseDef.itemsV2.length,
      columnMapping: {
        refCode: "kode_usulan",
        title: "nama_kegiatan",
        category: "bidang",
        location: "lokasi",
        budget: "pagu",
        kind: "jenis",
        fundingSource: "sumber_dana",
      },
      uploadedBy: options.createdByUserId ?? null,
    });

    const insertedV2 = await tx
      .insert(budgetItemsV2)
      .values(
        caseDef.itemsV2.map((item) => ({
          cycleId,
          revision,
          sourceRow: item.sourceRow,
          refCode: item.refCode ?? null,
          title: item.title,
          category: item.category,
          locationTag: item.locationTag,
          finalBudget: item.finalBudget,
          kind: item.kind,
          fundingSource: item.fundingSource,
          raw: {
            kode_usulan: item.refCode ?? "",
            nama_kegiatan: item.title,
            bidang: item.rawBidang,
            lokasi: item.locationTag,
            pagu: String(item.finalBudget),
            jenis: item.kind,
            sumber_dana: item.fundingSource,
          },
        })),
      )
      .returning();

    const v2Hash = computeV2Hash({
      cycleId,
      revision,
      fileSha256,
      items: insertedV2.map((item) => ({
        row: item.sourceRow,
        refCode: item.refCode,
        title: item.title,
        category: item.category,
        location: item.locationTag,
        budget: item.finalBudget,
        kind: item.kind,
      })),
    });

    await appendAudit("V2_IMPORTED", "v2_import", `${cycleId}:rev:${revision}`, "PERANGKAT", {
      revision,
      v2Hash,
      rowCount: insertedV2.length,
    });

    const diffRows = computePolicyDiff(
      ranked.map((p) => ({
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

    const summary = computeDiffSummary(ranked, diffRows);

    const diffAudit = await appendAudit("DIFF_COMPUTED", "budget_cycle", cycleId, "PERANGKAT", {
      revision,
      alignmentScore: summary.alignmentScore,
      counts: summary.counts,
      injectedTotal: summary.injectedTotal,
    });

    const insertedDiffs = await tx
      .insert(diffResults)
      .values(
        diffRows.map((row) => ({
          cycleId,
          v2Revision: revision,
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
      )
      .returning();

    await tx
      .update(budgetCycles)
      .set({
        status: "DIFFED",
        v2Hash,
        v2Revision: revision,
        alignmentScore: summary.alignmentScore.toFixed(2),
      })
      .where(eq(budgetCycles.id, cycleId));

    // 7. Contoh yang sudah terbit: lengkapi penjelasan lalu terbitkan Berita Acara (DIFFED -> PUBLISHED)
    if (options.targetStage === "PUBLISHED") {
      await publishCaseStudy(tx, {
        caseDef,
        cycleId,
        revision,
        v1Hash,
        v2Hash,
        lockedAt,
        proposals: ranked,
        items: insertedV2,
        diffs: insertedDiffs,
        lastAudit: diffAudit,
        appendAudit,
        generatedBy: options.createdByUserId ?? null,
      });
    }

    return {
      regionId: region!.id,
      cycleId,
      sandboxSessionId,
      demoVoterToken: formattedFirstToken,
      demoVoterTokenHash: firstTokenHash,
      status: options.targetStage,
      v1Hash,
      v2Hash,
      alignmentScore: summary.alignmentScore,
    };
  });
}

/**
 * Melanjutkan studi kasus sampai terbit, dengan urutan yang sama seperti di aplikasi: penjelasan resmi, Berita Acara,
 * penerbitan, lalu Berita Acara final. Yang final dibuat setelah CYCLE_PUBLISHED supaya segelnya mencakup seluruh
 * catatan, sehingga hasil cek keasliannya "asli dan belum berubah".
 */
async function publishCaseStudy(
  tx: SandiraDatabase,
  ctx: {
    caseDef: CaseStudyDefinition;
    cycleId: string;
    revision: number;
    v1Hash: string;
    v2Hash: string;
    lockedAt: Date;
    proposals: Array<typeof proposalsV1.$inferSelect & { rankOrder: number }>;
    items: Array<typeof budgetItemsV2.$inferSelect>;
    diffs: Array<typeof diffResults.$inferSelect>;
    lastAudit: AuditStamp;
    appendAudit: AppendAudit;
    generatedBy: string | null;
  },
): Promise<void> {
  const { caseDef, cycleId, revision, v1Hash, v2Hash, appendAudit } = ctx;
  const v1ById = new Map(ctx.proposals.map((p) => [p.id, p]));
  const v2ById = new Map(ctx.items.map((i) => [i.id, i]));
  let lastAudit = ctx.lastAudit;

  const diffs: typeof ctx.diffs = [];
  for (const row of ctx.diffs) {
    if (row.reviewState === "PENDING") {
      throw new Error(`Contoh ${caseDef.slug} masih punya kegiatan mirip yang belum diperiksa BPD, jadi belum bisa terbit.`);
    }
    if (!requiresOfficialReason(row.diffStatus)) {
      diffs.push(row);
      continue;
    }
    const code = row.v1Id ? v1ById.get(row.v1Id)?.code : undefined;
    const sourceRow = row.v2Id ? v2ById.get(row.v2Id)?.sourceRow : undefined;
    const reason =
      caseDef.proposalsV1.find((p) => p.code === code)?.sampleReason ??
      caseDef.itemsV2.find((i) => i.sourceRow === sourceRow)?.sampleReason;
    if (!reason) {
      throw new Error(`Contoh ${caseDef.slug} belum punya sampleReason untuk ${code ?? `baris anggaran ${sourceRow}`}, jadi belum bisa terbit.`);
    }
    lastAudit = await appendAudit("REASON_SET", "diff_result", row.id, "PERANGKAT", {
      diffId: row.id,
      version: 1,
      reasonTag: reason.tag,
      note: reason.note,
      link: reason.link ?? null,
      previousVersion: null,
    });
    const [explained] = await tx
      .update(diffResults)
      .set({
        reasonTag: reason.tag,
        reasonNote: reason.note,
        reasonLink: reason.link ?? null,
        reasonVersion: 1,
        reasonAt: lastAudit.createdAt,
        auditHash: lastAudit.hash,
      })
      .where(eq(diffResults.id, row.id))
      .returning();
    diffs.push(explained!);
  }

  const summary = computeDiffSummary(
    ctx.proposals,
    diffs.map((d) => ({ ...d, deltaPct: d.deltaPct !== null ? Number(d.deltaPct) : null })),
  );

  // Isi & urutan baris sama dengan halaman Bandingkan (getCyclePolicyDiffView di apps/web).
  const group = (r: DiffRowViewDto) => (r.v1 ? 1 : r.status === "INJECTED" ? 2 : 3);
  const rows = diffs
    .map((d): DiffRowViewDto => {
      const v1 = d.v1Id ? v1ById.get(d.v1Id) : undefined;
      const v2 = d.v2Id ? v2ById.get(d.v2Id) : undefined;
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
              rank: v1.rankOrder,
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
              link: d.reasonLink,
              version: d.reasonVersion,
              updatedAt: d.reasonAt?.toISOString() ?? null,
              updatedByName: "Perangkat Desa",
            }
          : null,
        auditHash: d.auditHash,
        clarificationsOpen: 0,
      };
    })
    .sort((a, b) => {
      const order = group(a) - group(b);
      if (order !== 0) return order;
      if (a.v1 && b.v1) return a.v1.rank - b.v1.rank;
      if (a.status === "INJECTED") return (b.v2?.budget ?? 0) - (a.v2?.budget ?? 0);
      return (a.v2?.sourceRow ?? 0) - (b.v2?.sourceRow ?? 0);
    });

  const createReport = async (seq: number) => {
    const reportId = randomUUID();
    const reportNumber = `BA-SDR-${caseDef.year}-${String(seq).padStart(4, "0")}`;
    const chainHeadHash = lastAudit.hash;
    const generatedAt = new Date(lastAudit.createdAt.getTime() + 500);
    const reportHash = computeReportHash({
      reportId,
      cycleId,
      v1Hash,
      v2Hash,
      revision,
      summary,
      chainHeadHash,
      generatedAt: generatedAt.toISOString(),
    });
    const payload: StoredReportPayload = {
      reportNumber,
      regionName: caseDef.region.name,
      regionType: caseDef.region.type,
      district: caseDef.region.district,
      regency: caseDef.region.regency,
      year: caseDef.year,
      v1Hash,
      v1LockedAt: ctx.lockedAt.toISOString(),
      v2Hash,
      v2Revision: revision,
      ballotCount: caseDef.simulatedBallotCount,
      diffSummary: summary,
      rows,
      openClarifications: [],
    };
    await tx.insert(reports).values({
      id: reportId,
      cycleId,
      v2Revision: revision,
      reportNumber,
      summary: payload as unknown as Record<string, unknown>,
      reportHash,
      chainHeadHash,
      generatedBy: ctx.generatedBy,
      generatedAt,
    });
    lastAudit = await appendAudit("REPORT_GENERATED", "report", reportId, "ADMIN", {
      reportId,
      reportNumber,
      reportHash,
      v2Revision: revision,
    });
  };

  await createReport(1);
  await tx.update(budgetCycles).set({ status: "PUBLISHED" }).where(eq(budgetCycles.id, cycleId));
  lastAudit = await appendAudit("CYCLE_PUBLISHED", "budget_cycle", cycleId, "ADMIN", {
    v1Hash,
    v2Hash,
    v2Revision: revision,
  });
  await createReport(2);
}

/**
 * Mengisi database dengan akun staf demo (ADMIN, PERANGKAT, AUDITOR) dan 3 studi kasus publik (idempoten).
 */
export async function seedDatabase(
  db: SandiraDatabase,
  pepper?: string,
): Promise<{
  staffCount: number;
  seededCases: Array<{ slug: string; cycleId: string; alignmentScore: number | null }>;
}> {
  let adminUserId: string | null = null;

  for (const acc of DEMO_STAFF_ACCOUNTS) {
    const existing = await db.select().from(users).where(eq(users.email, acc.email)).limit(1);
    if (existing.length > 0) {
      if (acc.role === "ADMIN") {
        adminUserId = existing[0]!.id;
      }
      continue;
    }

    const passwordHash = await bcrypt.hash(acc.passwordPlain, 12);
    const [created] = await db
      .insert(users)
      .values({
        name: acc.name,
        email: acc.email,
        passwordHash,
        role: acc.role,
        isActive: true,
      })
      .returning();

    if (acc.role === "ADMIN") {
      adminUserId = created!.id;
    }
  }

  const seededCases: Array<{ slug: string; cycleId: string; alignmentScore: number | null }> = [];

  for (const caseDef of CASE_STUDIES) {
    // Cek apakah wilayah & siklus nyata (non-sandbox) sudah pernah di-seed
    const existingRegions = await db
      .select()
      .from(regions)
      .where(and(eq(regions.name, caseDef.region.name), eq(regions.isSandbox, false)))
      .limit(1);

    if (existingRegions.length > 0) {
      const existingCycles = await db
        .select()
        .from(budgetCycles)
        .where(
          and(
            eq(budgetCycles.regionId, existingRegions[0]!.id),
            eq(budgetCycles.year, caseDef.year),
            isNull(budgetCycles.sandboxSessionId),
          ),
        )
        .limit(1);

      if (existingCycles.length > 0) {
        seededCases.push({
          slug: caseDef.slug,
          cycleId: existingCycles[0]!.id,
          alignmentScore: existingCycles[0]!.alignmentScore
            ? Number(existingCycles[0]!.alignmentScore)
            : null,
        });
        continue;
      }
    }

    const instantiated = await instantiateCaseStudy(db, {
      slug: caseDef.slug,
      targetStage: caseDef.publicStage,
      isSandbox: false,
      pepper,
      createdByUserId: adminUserId,
    });

    seededCases.push({
      slug: caseDef.slug,
      cycleId: instantiated.cycleId,
      alignmentScore: instantiated.alignmentScore,
    });
  }

  return {
    staffCount: DEMO_STAFF_ACCOUNTS.length,
    seededCases,
  };
}

/**
 * Menulis berkas sampel CSV & Excel (.xlsx) serta template V2 ke direktori tujuan.
 */
export async function exportTemplateAndSampleFiles(targetDir: string): Promise<void> {
  mkdirSync(targetDir, { recursive: true });

  const sukamaju = getCaseStudyBySlug("sukamaju-2026")!;
  const templateCsv = [
    "kode_usulan,nama_kegiatan,bidang,lokasi,pagu,jenis,sumber_dana",
    "USL-2026-001,Normalisasi Saluran Drainase RW 03,Pelaksanaan Pembangunan Desa,RW 03,185000000,USULAN,DD",
    ",Pembangunan Paving Jalan Usaha Tani Dusun II,Pelaksanaan Pembangunan Desa,Dusun II,125000000,USULAN,DD",
    ",Pengadaan Gapura & Papan Nama Kantor Desa,Penyelenggaraan Pemerintahan Desa,,210000000,USULAN,ADD",
    ",Penghasilan Tetap & Tunjangan Perangkat Desa,Penyelenggaraan Pemerintahan Desa,,420000000,RUTIN,ADD",
    ",BLT Dana Desa,Penanggulangan Bencana Darurat dan Mendesak,,180000000,WAJIB,DD",
  ].join("\n");

  writeFileSync(resolve(targetDir, "v2-template.csv"), templateCsv, "utf8");

  const wbTemplate = new ExcelJS.Workbook();
  const wsTemplate = wbTemplate.addWorksheet("Template APBDes V2");
  wsTemplate.addRow(["kode_usulan", "nama_kegiatan", "bidang", "lokasi", "pagu", "jenis", "sumber_dana"]);
  wsTemplate.addRow(["USL-2026-001", "Normalisasi Saluran Drainase RW 03", "Pelaksanaan Pembangunan Desa", "RW 03", 185_000_000, "USULAN", "DD"]);
  wsTemplate.addRow(["", "Pembangunan Paving Jalan Usaha Tani Dusun II", "Pelaksanaan Pembangunan Desa", "Dusun II", 125_000_000, "USULAN", "DD"]);
  wsTemplate.addRow(["", "Pengadaan Gapura & Papan Nama Kantor Desa", "Penyelenggaraan Pemerintahan Desa", "", 210_000_000, "USULAN", "ADD"]);
  wsTemplate.addRow(["", "Penghasilan Tetap & Tunjangan Perangkat Desa", "Penyelenggaraan Pemerintahan Desa", "", 420_000_000, "RUTIN", "ADD"]);
  wsTemplate.addRow(["", "BLT Dana Desa", "Penanggulangan Bencana Darurat dan Mendesak", "", 180_000_000, "WAJIB", "DD"]);
  await wbTemplate.xlsx.writeFile(resolve(targetDir, "v2-template.xlsx"));

  for (const cs of CASE_STUDIES) {
    writeFileSync(resolve(targetDir, `${cs.slug}-v2.csv`), buildCaseStudyV2Csv(cs), "utf8");
  }

  const wbSukamaju = new ExcelJS.Workbook();
  const wsSukamaju = wbSukamaju.addWorksheet("APBDes Sukamaju 2026");
  wsSukamaju.addRow(["kode_usulan", "nama_kegiatan", "bidang", "lokasi", "pagu", "jenis", "sumber_dana"]);
  for (const item of sukamaju.itemsV2) {
    wsSukamaju.addRow([
      item.refCode ?? "",
      item.title,
      item.rawBidang,
      item.locationTag === "SELURUH WILAYAH" ? "" : item.locationTag,
      item.finalBudget,
      item.kind,
      item.fundingSource,
    ]);
  }
  await wbSukamaju.xlsx.writeFile(resolve(targetDir, "sukamaju-2026-v2.xlsx"));
}
