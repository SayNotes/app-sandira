import bcrypt from "bcryptjs";
import {
  CATEGORIES,
  SandiraError,
  type Category,
  type SessionIdentity,
} from "@sandira/shared";
import {
  formatVoterToken,
  generateRawVoterToken,
  hashVoterToken,
  normalizeLocation,
  parseCsvToRawTable,
  parseRupiahValue,
  resolveImportedCategory,
} from "@sandira/engine";
import {
  and,
  asc,
  auditLog,
  ballotSubmissions,
  budgetCycles,
  count,
  desc,
  eq,
  ilike,
  inArray,
  isNull,
  proposalsV1,
  regions,
  reports,
  users,
  voterTokens,
} from "@sandira/db";
import { assertCycleWriteAccess } from "../auth/guards";
import { getReadyDb } from "../db-init";
import { getVoterTokenPepper } from "../env";
import { uncountedSampleFamilies } from "./ballot-count";
import { appendAuditEntryInTx } from "./audit.service";

export async function listPublicRegionsWithCycles() {
  const db = await getReadyDb();
  const regionRows = await db
    .select()
    .from(regions)
    .where(eq(regions.isSandbox, false))
    .orderBy(asc(regions.name));

  const cycleRows = await db
    .select()
    .from(budgetCycles)
    .where(isNull(budgetCycles.sandboxSessionId))
    .orderBy(desc(budgetCycles.year), desc(budgetCycles.createdAt));

  // Laporan terbaru tiap desa yang sudah terbit, untuk tombol cek keaslian di halaman verifikasi
  const publishedIds = cycleRows.filter((c) => c.status === "PUBLISHED").map((c) => c.id);
  const reportRows =
    publishedIds.length > 0
      ? await db
          .select({ id: reports.id, cycleId: reports.cycleId })
          .from(reports)
          .where(inArray(reports.cycleId, publishedIds))
          .orderBy(desc(reports.generatedAt))
      : [];

  return {
    regions: regionRows.map((r) => ({
      id: r.id,
      name: r.name,
      type: r.type,
      district: r.district,
      regency: r.regency,
      ceilingBudget: r.ceilingBudget,
      isSandbox: r.isSandbox,
      createdAt: r.createdAt.toISOString(),
    })),
    cycles: cycleRows.map((c) => {
      const reg = regionRows.find((r) => r.id === c.regionId);
      return {
        id: c.id,
        regionId: c.regionId,
        regionName: reg?.name ?? "Wilayah",
        regionType: reg?.type ?? "DESA",
        district: reg?.district ?? null,
        regency: reg?.regency ?? null,
        ceilingBudget: reg?.ceilingBudget ?? 0,
        year: c.year,
        status: c.status,
        creditQuota: c.creditQuota,
        v1Hash: c.v1Hash,
        v2Hash: c.v2Hash,
        v2Revision: c.v2Revision,
        alignmentScore: c.alignmentScore ? Number(c.alignmentScore) : null,
        latestReportId: reportRows.find((r) => r.cycleId === c.id)?.id ?? null,
        createdAt: c.createdAt.toISOString(),
      };
    }),
  };
}

export async function createRegionRecord(input: {
  name: string;
  type: "DESA" | "KELURAHAN";
  district?: string | null;
  regency?: string | null;
  ceilingBudget: number;
}) {
  const db = await getReadyDb();
  const [created] = await db
    .insert(regions)
    .values({
      name: input.name,
      type: input.type,
      district: input.district ?? null,
      regency: input.regency ?? null,
      ceilingBudget: input.ceilingBudget,
      isSandbox: false,
    })
    .returning();

  return {
    ...created!,
    createdAt: created!.createdAt.toISOString(),
  };
}

export async function createBudgetCycleRecord(
  input: {
    regionId: string;
    year: number;
    creditQuota: number;
    votingOpensAt?: string | null;
    votingClosesAt?: string | null;
  },
  session: SessionIdentity,
) {
  const db = await getReadyDb();
  const [region] = await db
    .select()
    .from(regions)
    .where(eq(regions.id, input.regionId))
    .limit(1);

  if (!region) {
    throw new SandiraError("NOT_FOUND", "Wilayah tidak ditemukan.");
  }

  return await db.transaction(async (tx) => {
    const [cycle] = await tx
      .insert(budgetCycles)
      .values({
        regionId: input.regionId,
        year: input.year,
        status: "DRAFT",
        creditQuota: input.creditQuota,
        votingOpensAt: input.votingOpensAt ? new Date(input.votingOpensAt) : null,
        votingClosesAt: input.votingClosesAt ? new Date(input.votingClosesAt) : null,
        createdBy: session.userId ?? null,
      })
      .returning();

    await appendAuditEntryInTx(tx, {
      cycleId: cycle!.id,
      action: "CYCLE_CREATED",
      entityType: "budget_cycle",
      entityId: cycle!.id,
      actorRole: session.role,
      actorRef: session.userId ?? null,
      payload: {
        regionName: region.name,
        year: input.year,
        creditQuota: input.creditQuota,
      },
    });

    return {
      ...cycle!,
      alignmentScore: null,
      createdAt: cycle!.createdAt.toISOString(),
      votingOpensAt: cycle!.votingOpensAt?.toISOString() ?? null,
      votingClosesAt: cycle!.votingClosesAt?.toISOString() ?? null,
      v1LockedAt: null,
    };
  });
}

export async function getCycleSummaryById(cycleId: string) {
  const db = await getReadyDb();
  const [cycle] = await db
    .select()
    .from(budgetCycles)
    .where(eq(budgetCycles.id, cycleId))
    .limit(1);

  if (!cycle) {
    throw new SandiraError("NOT_FOUND", "Data anggaran desa tidak ditemukan. Silakan kembali ke beranda lalu pilih desa Anda.");
  }

  const [region] = await db
    .select()
    .from(regions)
    .where(eq(regions.id, cycle.regionId))
    .limit(1);

  const [propCountRow] = await db
    .select({ total: count() })
    .from(proposalsV1)
    .where(eq(proposalsV1.cycleId, cycleId));

  const [ballotCountRow] = await db
    .select({ total: count() })
    .from(ballotSubmissions)
    .where(eq(ballotSubmissions.cycleId, cycleId));

  // Setelah hasil suara dikunci, jumlah pemilih resmi adalah angka yang ikut tersegel di catatan V1_LOCKED,
  // sama dengan halaman Hasil Suara dan PDF Berita Acara.
  const [lockLog] = cycle.v1Hash
    ? await db
        .select({ payload: auditLog.payload })
        .from(auditLog)
        .where(and(eq(auditLog.cycleId, cycleId), eq(auditLog.action, "V1_LOCKED")))
        .limit(1)
    : [];
  const sealedBallotCount = lockLog?.payload?.ballotCount;
  const ballotCount =
    typeof sealedBallotCount === "number"
      ? sealedBallotCount
      : Number(ballotCountRow?.total ?? 0) + (await uncountedSampleFamilies(db, cycle));

  const [tokenCountRow] = await db
    .select({ total: count() })
    .from(voterTokens)
    .where(eq(voterTokens.cycleId, cycleId));

  const latestReports = await db
    .select()
    .from(reports)
    .where(eq(reports.cycleId, cycleId))
    .orderBy(desc(reports.generatedAt))
    .limit(5);

  return {
    id: cycle.id,
    regionId: cycle.regionId,
    region: region
      ? {
          id: region.id,
          name: region.name,
          type: region.type,
          district: region.district,
          regency: region.regency,
          ceilingBudget: region.ceilingBudget,
          isSandbox: region.isSandbox,
          createdAt: region.createdAt.toISOString(),
        }
      : null,
    year: cycle.year,
    status: cycle.status,
    creditQuota: cycle.creditQuota,
    votingOpensAt: cycle.votingOpensAt?.toISOString() ?? null,
    votingClosesAt: cycle.votingClosesAt?.toISOString() ?? null,
    v1Hash: cycle.v1Hash,
    v1LockedAt: cycle.v1LockedAt?.toISOString() ?? null,
    v2Hash: cycle.v2Hash,
    v2Revision: cycle.v2Revision,
    alignmentScore: cycle.alignmentScore ? Number(cycle.alignmentScore) : null,
    sandboxSessionId: cycle.sandboxSessionId,
    createdAt: cycle.createdAt.toISOString(),
    stats: {
      proposalCount: Number(propCountRow?.total ?? 0),
      ballotCount,
      tokenCount: Number(tokenCountRow?.total ?? 0),
    },
    reports: latestReports.map((r) => ({
      id: r.id,
      reportNumber: r.reportNumber,
      v2Revision: r.v2Revision,
      reportHash: r.reportHash,
      chainHeadHash: r.chainHeadHash,
      generatedAt: r.generatedAt.toISOString(),
    })),
  };
}

export async function openVotingForCycle(cycleId: string, session: SessionIdentity) {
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

  if (cycle.status !== "DRAFT") {
    throw new SandiraError(
      "CYCLE_INVALID_STATUS",
      "Pemungutan suara sudah pernah dibuka sebelumnya.",
    );
  }

  const [propCount] = await db
    .select({ total: count() })
    .from(proposalsV1)
    .where(eq(proposalsV1.cycleId, cycleId));

  if (Number(propCount?.total ?? 0) < 2) {
    throw new SandiraError(
      "VALIDATION_ERROR",
      "Tambahkan minimal 2 usulan kegiatan warga terlebih dahulu sebelum membuka pemungutan suara.",
    );
  }

  const [tokCount] = await db
    .select({ total: count() })
    .from(voterTokens)
    .where(eq(voterTokens.cycleId, cycleId));

  if (Number(tokCount?.total ?? 0) < 1) {
    throw new SandiraError(
      "VALIDATION_ERROR",
      "Buat minimal 1 kartu suara keluarga terlebih dahulu di halaman Pengurus Desa sebelum membuka pemungutan suara.",
    );
  }

  const opensAt = cycle.votingOpensAt ?? new Date();
  const closesAt =
    cycle.votingClosesAt ?? new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

  return await db.transaction(async (tx) => {
    await tx
      .update(budgetCycles)
      .set({
        status: "VOTING",
        votingOpensAt: opensAt,
        votingClosesAt: closesAt,
      })
      .where(eq(budgetCycles.id, cycleId));

    const audit = await appendAuditEntryInTx(tx, {
      cycleId,
      action: "VOTING_OPENED",
      entityType: "budget_cycle",
      entityId: cycleId,
      actorRole: session.role,
      actorRef: session.userId ?? null,
      payload: {
        proposalCount: Number(propCount?.total ?? 0),
        votingOpensAt: opensAt.toISOString(),
        votingClosesAt: closesAt.toISOString(),
      },
    });

    return {
      status: "VOTING" as const,
      votingOpensAt: opensAt.toISOString(),
      votingClosesAt: closesAt.toISOString(),
      auditHash: audit.hash,
    };
  });
}

export async function generateBatchVoterTokens(
  cycleId: string,
  tokenCount: number,
  prefix: string,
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

  const [existingCount] = await db
    .select({ total: count() })
    .from(voterTokens)
    .where(eq(voterTokens.cycleId, cycleId));

  const startIdx = Number(existingCount?.total ?? 0) + 1;
  const pepper = getVoterTokenPepper();
  const generated: Array<{ label: string; token: string; tokenHash: string }> = [];

  for (let i = 0; i < tokenCount; i++) {
    const raw = generateRawVoterToken();
    const formatted = formatVoterToken(raw);
    const label = `${prefix.toUpperCase()}-${String(startIdx + i).padStart(3, "0")}`;
    generated.push({
      label,
      token: formatted,
      tokenHash: hashVoterToken(formatted, pepper),
    });
  }

  await db.insert(voterTokens).values(
    generated.map((g) => ({
      cycleId,
      tokenHash: g.tokenHash,
      label: g.label,
    })),
  );

  return {
    cycleId,
    count: generated.length,
    tokens: generated.map((g) => ({ label: g.label, token: g.token })),
  };
}

export async function listCycleProposals(
  cycleId: string,
  filters: {
    category?: Category;
    location?: string;
    sort?: "rank" | "budget";
    q?: string;
  } = {},
) {
  const db = await getReadyDb();
  const conditions = [eq(proposalsV1.cycleId, cycleId)];

  if (filters.category && (CATEGORIES as readonly string[]).includes(filters.category)) {
    conditions.push(eq(proposalsV1.category, filters.category));
  }
  if (filters.location && filters.location.trim().length > 0) {
    conditions.push(eq(proposalsV1.locationTag, filters.location.trim()));
  }
  if (filters.q && filters.q.trim().length > 0) {
    conditions.push(ilike(proposalsV1.title, `%${filters.q.trim()}%`));
  }

  const rows = await db
    .select()
    .from(proposalsV1)
    .where(and(...conditions));

  const sorted = [...rows].sort((a, b) => {
    if (filters.sort === "budget") {
      return b.estBudget - a.estBudget;
    }
    if (a.rankOrder !== null && b.rankOrder !== null) {
      return a.rankOrder - b.rankOrder;
    }
    if (b.qvTotalVotes !== a.qvTotalVotes) {
      return b.qvTotalVotes - a.qvTotalVotes;
    }
    if (b.qvVoterCount !== a.qvVoterCount) {
      return b.qvVoterCount - a.qvVoterCount;
    }
    if (a.estBudget !== b.estBudget) {
      return a.estBudget - b.estBudget;
    }
    return a.code.localeCompare(b.code, "en");
  });

  return sorted.map((p, idx) => ({
    id: p.id,
    cycleId: p.cycleId,
    code: p.code,
    title: p.title,
    description: p.description,
    category: p.category,
    locationTag: p.locationTag,
    estBudget: p.estBudget,
    proposer: p.proposer,
    qvTotalVotes: p.qvTotalVotes,
    qvVoterCount: p.qvVoterCount,
    rankOrder: p.rankOrder ?? idx + 1,
    createdAt: p.createdAt.toISOString(),
  }));
}

export async function addProposalToCycle(
  cycleId: string,
  input: {
    title: string;
    description?: string | null;
    category: Category;
    locationTag: string;
    estBudget: number;
    proposer?: string | null;
    code?: string;
  },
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

  if (cycle.status !== "DRAFT") {
    throw new SandiraError(
      "CYCLE_INVALID_STATUS",
      "Usulan baru tidak bisa ditambahkan karena pemungutan suara sudah dimulai.",
    );
  }

  let code = input.code?.trim().toUpperCase();
  if (!code) {
    const existing = await db
      .select({ code: proposalsV1.code })
      .from(proposalsV1)
      .where(eq(proposalsV1.cycleId, cycleId));
    const maxNum = existing.reduce((acc, row) => {
      const m = /(\d{3})$/.exec(row.code);
      const n = m ? Number.parseInt(m[1]!, 10) : 0;
      return n > acc ? n : acc;
    }, 0);
    code = `USL-${cycle.year}-${String(maxNum + 1).padStart(3, "0")}`;
  }

  const normalizedLoc = normalizeLocation(input.locationTag, input.title);

  const [created] = await db
    .insert(proposalsV1)
    .values({
      cycleId,
      code,
      title: input.title.trim(),
      description: input.description?.trim() || null,
      category: input.category,
      locationTag: normalizedLoc,
      estBudget: input.estBudget,
      proposer: input.proposer?.trim() || null,
    })
    .returning();

  return created!;
}

export async function modifyProposalInDraft(
  proposalId: string,
  input: Partial<{
    title: string;
    description: string | null;
    category: Category;
    locationTag: string;
    estBudget: number;
    proposer: string | null;
  }>,
  session: SessionIdentity,
) {
  const db = await getReadyDb();
  const [existing] = await db
    .select()
    .from(proposalsV1)
    .where(eq(proposalsV1.id, proposalId))
    .limit(1);

  if (!existing) {
    throw new SandiraError("NOT_FOUND", "Usulan tidak ditemukan.");
  }

  const [cycle] = await db
    .select()
    .from(budgetCycles)
    .where(eq(budgetCycles.id, existing.cycleId))
    .limit(1);

  if (!cycle) {
    throw new SandiraError("NOT_FOUND", "Data anggaran desa tidak ditemukan. Silakan kembali ke beranda lalu pilih desa Anda.");
  }
  assertCycleWriteAccess(session, cycle);

  if (cycle.status !== "DRAFT") {
    throw new SandiraError(
      "CYCLE_INVALID_STATUS",
      "Daftar usulan sudah dikunci karena pemungutan suara sudah dimulai.",
    );
  }

  const nextTitle = input.title?.trim() ?? existing.title;
  const nextLoc =
    input.locationTag !== undefined
      ? normalizeLocation(input.locationTag, nextTitle)
      : existing.locationTag;

  const [updated] = await db
    .update(proposalsV1)
    .set({
      title: nextTitle,
      description:
        input.description !== undefined ? input.description : existing.description,
      category: input.category ?? existing.category,
      locationTag: nextLoc,
      estBudget: input.estBudget ?? existing.estBudget,
      proposer: input.proposer !== undefined ? input.proposer : existing.proposer,
      updatedAt: new Date(),
    })
    .where(eq(proposalsV1.id, proposalId))
    .returning();

  return updated!;
}

export async function removeProposalInDraft(proposalId: string, session: SessionIdentity) {
  const db = await getReadyDb();
  const [existing] = await db
    .select()
    .from(proposalsV1)
    .where(eq(proposalsV1.id, proposalId))
    .limit(1);

  if (!existing) {
    throw new SandiraError("NOT_FOUND", "Usulan tidak ditemukan.");
  }

  const [cycle] = await db
    .select()
    .from(budgetCycles)
    .where(eq(budgetCycles.id, existing.cycleId))
    .limit(1);

  if (!cycle) {
    throw new SandiraError("NOT_FOUND", "Data anggaran desa tidak ditemukan. Silakan kembali ke beranda lalu pilih desa Anda.");
  }
  assertCycleWriteAccess(session, cycle);

  if (cycle.status !== "DRAFT") {
    throw new SandiraError(
      "CYCLE_INVALID_STATUS",
      "Usulan tidak dapat dihapus setelah pemungutan suara dibuka.",
    );
  }

  await db.delete(proposalsV1).where(eq(proposalsV1.id, proposalId));
  return { deletedId: proposalId };
}

export async function importProposalsCsvInDraft(
  cycleId: string,
  csvContent: string,
  session: SessionIdentity,
) {
  const rawTable = parseCsvToRawTable(csvContent);
  const titleHeader =
    rawTable.headers.find((h) => /judul|nama|uraian|usulan|kegiatan/i.test(h)) ??
    rawTable.headers[0]!;
  const budgetHeader =
    rawTable.headers.find((h) => /pagu|estimasi|biaya|anggaran|jumlah/i.test(h)) ??
    rawTable.headers[1]!;
  const catHeader = rawTable.headers.find((h) => /kategori|bidang/i.test(h));
  const locHeader = rawTable.headers.find((h) => /lokasi|rw|dusun/i.test(h));
  const propHeader = rawTable.headers.find((h) => /pengusul|forum/i.test(h));
  const descHeader = rawTable.headers.find((h) => /deskripsi|keterangan/i.test(h));

  // Tahap 1: validasi SELURUH baris dulu. Bila ada satu baris salah, tidak ada yang disimpan.
  const parsedRows: Array<{
    title: string;
    description: string | null;
    category: Category;
    locationTag: string;
    estBudget: number;
    proposer: string | null;
  }> = [];
  for (const r of rawTable.rows) {
    const title = (r.cells[titleHeader] ?? "").trim();
    if (!title) continue;
    const budgetRes = parseRupiahValue(r.cells[budgetHeader] ?? "");
    if (!budgetRes.ok || budgetRes.value <= 0) {
      throw new SandiraError(
        "IMPORT_HAS_ERRORS",
        `Baris ${r.sourceRow}: ${budgetRes.ok ? "Estimasi biaya harus > Rp0." : budgetRes.message} Belum ada usulan yang disimpan; perbaiki baris ini lalu unggah ulang berkasnya.`,
      );
    }
    const cat = resolveImportedCategory(
      catHeader ? r.cells[catHeader] : null,
      title,
    ).category;
    const loc = locHeader ? r.cells[locHeader] ?? "SELURUH WILAYAH" : "SELURUH WILAYAH";

    parsedRows.push({
      title,
      description: (descHeader ? r.cells[descHeader]?.trim() : "") || null,
      category: cat,
      locationTag: normalizeLocation(loc, title),
      estBudget: budgetRes.value,
      proposer: (propHeader ? r.cells[propHeader]?.trim() : "") || null,
    });
  }

  if (parsedRows.length === 0) {
    return { importedCount: 0, proposals: [] };
  }

  // Tahap 2: simpan semua baris dalam satu transaksi (atomik).
  const db = await getReadyDb();
  const created = await db.transaction(async (tx) => {
    const [cycle] = await tx
      .select()
      .from(budgetCycles)
      .where(eq(budgetCycles.id, cycleId))
      .limit(1)
      .for("update");

    if (!cycle) {
      throw new SandiraError("NOT_FOUND", "Data anggaran desa tidak ditemukan. Silakan kembali ke beranda lalu pilih desa Anda.");
    }
    assertCycleWriteAccess(session, cycle);

    if (cycle.status !== "DRAFT") {
      throw new SandiraError(
        "CYCLE_INVALID_STATUS",
        "Usulan baru tidak bisa ditambahkan karena pemungutan suara sudah dimulai.",
      );
    }

    const existing = await tx
      .select({ code: proposalsV1.code })
      .from(proposalsV1)
      .where(eq(proposalsV1.cycleId, cycleId));
    let nextNum = existing.reduce((acc, row) => {
      const m = /(\d{3})$/.exec(row.code);
      const n = m ? Number.parseInt(m[1]!, 10) : 0;
      return n > acc ? n : acc;
    }, 0);

    return await tx
      .insert(proposalsV1)
      .values(
        parsedRows.map((row) => {
          nextNum += 1;
          return {
            cycleId,
            code: `USL-${cycle.year}-${String(nextNum).padStart(3, "0")}`,
            ...row,
          };
        }),
      )
      .returning();
  });

  return { importedCount: created.length, proposals: created };
}

export async function createStaffAccount(input: {
  regionId?: string | null;
  name: string;
  email: string;
  password: string;
  role: "AUDITOR" | "PERANGKAT" | "ADMIN";
}) {
  const db = await getReadyDb();
  const cleanEmail = input.email.trim().toLowerCase();
  const existing = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, cleanEmail))
    .limit(1);

  if (existing.length > 0) {
    throw new SandiraError(
      "VALIDATION_ERROR",
      "Alamat email tersebut sudah terdaftar pada akun staf lain.",
    );
  }

  const passwordHash = await bcrypt.hash(input.password, 12);
  const [created] = await db
    .insert(users)
    .values({
      regionId: input.regionId ?? null,
      name: input.name.trim(),
      email: cleanEmail,
      passwordHash,
      role: input.role,
      isActive: true,
    })
    .returning({
      id: users.id,
      name: users.name,
      email: users.email,
      role: users.role,
      isActive: users.isActive,
      createdAt: users.createdAt,
    });

  return {
    ...created!,
    createdAt: created!.createdAt.toISOString(),
  };
}

export async function listStaffAccounts() {
  const db = await getReadyDb();
  const rows = await db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      role: users.role,
      isActive: users.isActive,
      createdAt: users.createdAt,
    })
    .from(users)
    .orderBy(asc(users.role), asc(users.name));

  return rows.map((r) => ({
    ...r,
    createdAt: r.createdAt.toISOString(),
  }));
}
