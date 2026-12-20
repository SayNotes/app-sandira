import {
  SandiraError,
  type BallotAllocation,
  type SessionIdentity,
} from "@sandira/shared";
import {
  buildCanonicalV1Snapshot,
  computeReceiptHash,
  computeV1Hash,
  rankProposals,
  serializeSafeCsv,
  sha256Hex,
  validateBallot,
} from "@sandira/engine";
import {
  and,
  asc,
  auditLog,
  ballotSubmissions,
  budgetCycles,
  count,
  eq,
  proposalsV1,
  qvBallots,
  regions,
  sql,
} from "@sandira/db";
import { assertCycleWriteAccess } from "../auth/guards";
import { getReadyDb } from "../db-init";
import { uncountedSampleFamilies } from "./ballot-count";
import { appendAuditEntryInTx } from "./audit.service";

function resolveVoterTokenHash(session: SessionIdentity, cycleId: string): string {
  if (session.voterTokenHash) {
    return session.voterTokenHash;
  }
  if (session.sandboxSessionId) {
    return sha256Hex(`sandbox-voter:${session.sandboxSessionId}:${cycleId}`);
  }
  throw new SandiraError(
    "TOKEN_INVALID",
    "Anda belum masuk menggunakan kartu suara keluarga untuk desa ini.",
  );
}

export async function getVoterBallotState(cycleId: string, session: SessionIdentity) {
  const db = await getReadyDb();
  const [cycle] = await db
    .select()
    .from(budgetCycles)
    .where(eq(budgetCycles.id, cycleId))
    .limit(1);

  if (!cycle) {
    throw new SandiraError("NOT_FOUND", "Data anggaran desa tidak ditemukan. Silakan kembali ke beranda lalu pilih desa Anda.");
  }

  const voterHash = resolveVoterTokenHash(session, cycleId);

  const rows = await db
    .select()
    .from(qvBallots)
    .where(
      and(
        eq(qvBallots.cycleId, cycleId),
        eq(qvBallots.voterTokenHash, voterHash),
      ),
    );

  const [submission] = await db
    .select()
    .from(ballotSubmissions)
    .where(
      and(
        eq(ballotSubmissions.cycleId, cycleId),
        eq(ballotSubmissions.voterTokenHash, voterHash),
      ),
    )
    .limit(1);

  const creditsSpent = rows.reduce((sum, r) => sum + r.creditsSpent, 0);

  return {
    cycleId,
    quota: cycle.creditQuota,
    creditsSpent,
    creditsRemaining: cycle.creditQuota - creditsSpent,
    receiptHash: submission?.receiptHash ?? null,
    submittedAt: submission?.submittedAt?.toISOString() ?? null,
    allocations: rows.map((r) => ({
      proposalId: r.proposalId,
      votes: r.votesCast,
      creditsSpent: r.creditsSpent,
    })),
  };
}

export async function castQuadraticVote(
  cycleId: string,
  allocations: readonly BallotAllocation[],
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

  if (cycle.status !== "VOTING") {
    throw new SandiraError(
      "CYCLE_INVALID_STATUS",
      "Pemungutan suara saat ini belum dibuka atau sudah selesai.",
    );
  }

  const now = Date.now();
  if (cycle.votingOpensAt && now < cycle.votingOpensAt.getTime()) {
    throw new SandiraError("VOTING_CLOSED", "Jadwal pemungutan suara belum dimulai.");
  }
  if (cycle.votingClosesAt && now > cycle.votingClosesAt.getTime()) {
    throw new SandiraError("VOTING_CLOSED", "Jadwal pemungutan suara telah berakhir.");
  }

  const cycleProposals = await db
    .select()
    .from(proposalsV1)
    .where(eq(proposalsV1.cycleId, cycleId));

  const proposalMap = new Map(cycleProposals.map((p) => [p.id, p]));
  const validIds = new Set(cycleProposals.map((p) => p.id));

  const validated = validateBallot(allocations, cycle.creditQuota, validIds);
  const voterHash = resolveVoterTokenHash(session, cycleId);

  return await db.transaction(async (tx) => {
    // Kunci baris siklus agar perubahan agregat suara bebas race condition
    await tx.execute(
      sql`SELECT id FROM budget_cycles WHERE id = ${cycleId} FOR UPDATE`,
    );

    const previousBallots = await tx
      .select()
      .from(qvBallots)
      .where(
        and(
          eq(qvBallots.cycleId, cycleId),
          eq(qvBallots.voterTokenHash, voterHash),
        ),
      );

    const prevVotesByProposal = new Map(
      previousBallots.map((b) => [b.proposalId, b.votesCast]),
    );
    const nextVotesByProposal = new Map(
      validated.nonZeroAllocations.map((a) => [a.proposalId, a.votes]),
    );

    await tx
      .delete(qvBallots)
      .where(
        and(
          eq(qvBallots.cycleId, cycleId),
          eq(qvBallots.voterTokenHash, voterHash),
        ),
      );

    if (validated.nonZeroAllocations.length > 0) {
      await tx.insert(qvBallots).values(
        validated.nonZeroAllocations.map((a) => ({
          cycleId,
          voterTokenHash: voterHash,
          proposalId: a.proposalId,
          votesCast: a.votes,
          creditsSpent: a.votes * a.votes,
        })),
      );
    }

    // Perbarui agregat qv_total_votes & qv_voter_count berbasis selisih (mendukung baik siklus murni maupun studi kasus sandbox)
    const affectedIds = new Set([
      ...prevVotesByProposal.keys(),
      ...nextVotesByProposal.keys(),
    ]);

    for (const pid of affectedIds) {
      const oldVotes = prevVotesByProposal.get(pid) ?? 0;
      const newVotes = nextVotesByProposal.get(pid) ?? 0;
      const voteDelta = newVotes - oldVotes;
      const voterDelta = (newVotes > 0 ? 1 : 0) - (oldVotes > 0 ? 1 : 0);

      if (voteDelta !== 0 || voterDelta !== 0) {
        await tx
          .update(proposalsV1)
          .set({
            qvTotalVotes: sql`GREATEST(0, ${proposalsV1.qvTotalVotes} + ${voteDelta})`,
            qvVoterCount: sql`GREATEST(0, ${proposalsV1.qvVoterCount} + ${voterDelta})`,
            updatedAt: new Date(),
          })
          .where(eq(proposalsV1.id, pid));
      }
    }

    const submittedAt = new Date();
    const submittedAtIso = submittedAt.toISOString();

    const receiptHash = computeReceiptHash({
      cycleId,
      voterTokenHash: voterHash,
      allocations: validated.nonZeroAllocations.map((a) => ({
        code: proposalMap.get(a.proposalId)!.code,
        votes: a.votes,
      })),
      submittedAt: submittedAtIso,
    });

    await tx
      .insert(ballotSubmissions)
      .values({
        cycleId,
        voterTokenHash: voterHash,
        receiptHash,
        totalCredits: validated.credits,
        submittedAt,
      })
      .onConflictDoUpdate({
        target: [ballotSubmissions.cycleId, ballotSubmissions.voterTokenHash],
        set: {
          receiptHash,
          totalCredits: validated.credits,
          submittedAt,
        },
      });

    await appendAuditEntryInTx(tx, {
      cycleId,
      action: "BALLOT_SUBMITTED",
      entityType: "ballot_submission",
      entityId: receiptHash,
      actorRole: "WARGA",
      payload: { receiptHash },
    });

    return {
      creditsSpent: validated.credits,
      creditsRemaining: validated.remaining,
      receiptHash,
      submittedAt: submittedAtIso,
    };
  });
}

export async function getCycleLeaderboard(cycleId: string) {
  const db = await getReadyDb();
  const [cycle] = await db
    .select()
    .from(budgetCycles)
    .where(eq(budgetCycles.id, cycleId))
    .limit(1);

  if (!cycle) {
    throw new SandiraError("NOT_FOUND", "Data anggaran desa tidak ditemukan. Silakan kembali ke beranda lalu pilih desa Anda.");
  }

  const props = await db
    .select()
    .from(proposalsV1)
    .where(eq(proposalsV1.cycleId, cycleId));

  const [subCount] = await db
    .select({ total: count() })
    .from(ballotSubmissions)
    .where(eq(ballotSubmissions.cycleId, cycleId));

  const ranked = rankProposals(props);

  return {
    cycleId,
    status: cycle.status,
    ballotCount: Number(subCount?.total ?? 0) + (await uncountedSampleFamilies(db, cycle)),
    updatedAt: new Date().toISOString(),
    items: ranked.map((p) => ({
      id: p.id,
      rank: p.rankOrder,
      code: p.code,
      title: p.title,
      category: p.category,
      locationTag: p.locationTag,
      estBudget: p.estBudget,
      totalVotes: p.qvTotalVotes,
      voterCount: p.qvVoterCount,
    })),
  };
}

export async function lockCycleCommitV1(cycleId: string, session: SessionIdentity) {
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

  if (cycle.status !== "VOTING") {
    throw new SandiraError(
      "CYCLE_INVALID_STATUS",
      "Hasil suara hanya bisa dikunci saat tahap warga memilih masih berjalan.",
    );
  }

  const [region] = await db
    .select()
    .from(regions)
    .where(eq(regions.id, cycle.regionId))
    .limit(1);

  const subs = await db
    .select()
    .from(ballotSubmissions)
    .where(eq(ballotSubmissions.cycleId, cycleId));

  if (subs.length < 1) {
    throw new SandiraError(
      "VALIDATION_ERROR",
      "Minimal harus ada 1 keluarga yang sudah memilih sebelum hasil suara dikunci.",
    );
  }

  const ballotCount = subs.length + (await uncountedSampleFamilies(db, cycle));

  return await db.transaction(async (tx) => {
    const props = await tx
      .select()
      .from(proposalsV1)
      .where(eq(proposalsV1.cycleId, cycleId));

    const ranked = rankProposals(props);

    // Wajib: perbarui rank_order SEBELUM mengubah status siklus ke LOCKED agar mematuhi trigger trg_protect_proposals_v1
    for (const r of ranked) {
      await tx
        .update(proposalsV1)
        .set({ rankOrder: r.rankOrder, updatedAt: new Date() })
        .where(eq(proposalsV1.id, r.id));
    }

    const lockedAt = new Date();
    const lockedAtIso = lockedAt.toISOString();

    const v1Hash = computeV1Hash({
      cycleId,
      region: region?.name ?? "Wilayah",
      year: cycle.year,
      lockedAt: lockedAtIso,
      creditQuota: cycle.creditQuota,
      ballotCount,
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
      receipts: subs.map((s) => s.receiptHash),
    });

    await tx
      .update(budgetCycles)
      .set({
        status: "LOCKED",
        v1Hash,
        v1LockedAt: lockedAt,
      })
      .where(eq(budgetCycles.id, cycleId));

    await appendAuditEntryInTx(tx, {
      cycleId,
      action: "V1_LOCKED",
      entityType: "budget_cycle",
      entityId: cycleId,
      actorRole: session.role,
      actorRef: session.userId ?? null,
      payload: {
        v1Hash,
        proposalCount: ranked.length,
        ballotCount,
      },
    });

    return {
      status: "LOCKED" as const,
      v1Hash,
      lockedAt: lockedAtIso,
      proposalCount: ranked.length,
      ballotCount,
    };
  });
}

export async function getCommitV1SnapshotData(cycleId: string) {
  const db = await getReadyDb();
  const [cycle] = await db
    .select()
    .from(budgetCycles)
    .where(eq(budgetCycles.id, cycleId))
    .limit(1);

  if (!cycle) {
    throw new SandiraError("NOT_FOUND", "Data anggaran desa tidak ditemukan. Silakan kembali ke beranda lalu pilih desa Anda.");
  }

  if (!cycle.v1Hash || !cycle.v1LockedAt) {
    throw new SandiraError(
      "CYCLE_INVALID_STATUS",
      "Hasil suara warga belum dikunci untuk tahun anggaran ini.",
    );
  }

  const [region] = await db
    .select()
    .from(regions)
    .where(eq(regions.id, cycle.regionId))
    .limit(1);

  const props = await db
    .select()
    .from(proposalsV1)
    .where(eq(proposalsV1.cycleId, cycleId))
    .orderBy(asc(proposalsV1.rankOrder));

  const subs = await db
    .select({ receiptHash: ballotSubmissions.receiptHash })
    .from(ballotSubmissions)
    .where(eq(ballotSubmissions.cycleId, cycleId));

  const lockLogs = await db
    .select()
    .from(auditLog)
    .where(and(eq(auditLog.cycleId, cycleId), eq(auditLog.action, "V1_LOCKED")))
    .limit(1);

  const ballotCount =
    typeof lockLogs[0]?.payload?.ballotCount === "number"
      ? (lockLogs[0].payload.ballotCount as number)
      : subs.length;

  const snapshot = buildCanonicalV1Snapshot({
    cycleId: cycle.id,
    region: region?.name ?? "Wilayah",
    year: cycle.year,
    lockedAt: cycle.v1LockedAt.toISOString(),
    creditQuota: cycle.creditQuota,
    ballotCount,
    proposals: props.map((p, idx) => ({
      code: p.code,
      title: p.title,
      category: p.category,
      location: p.locationTag,
      estBudget: p.estBudget,
      totalVotes: p.qvTotalVotes,
      voterCount: p.qvVoterCount,
      rank: p.rankOrder ?? idx + 1,
    })),
    receipts: subs.map((s) => s.receiptHash),
  });

  return {
    v1Hash: cycle.v1Hash,
    lockedAt: cycle.v1LockedAt.toISOString(),
    ballotCount,
    snapshot,
  };
}

export async function exportCommitV1Csv(cycleId: string): Promise<string> {
  const { snapshot, v1Hash } = await getCommitV1SnapshotData(cycleId);
  return serializeSafeCsv(
    [
      "peringkat",
      "kode_usulan",
      "judul_usulan",
      "kategori",
      "lokasi",
      "estimasi_pagu_rp",
      "total_suara_qv",
      "jumlah_pemilih",
      "v1_hash",
    ],
    snapshot.proposals.map((p) => [
      p.rank,
      p.code,
      p.title,
      p.category,
      p.location,
      p.estBudget,
      p.totalVotes,
      p.voterCount,
      v1Hash,
    ]),
  );
}

export async function verifyReceiptInCommitV1(cycleId: string, receiptHash: string) {
  const { snapshot, v1Hash, lockedAt } = await getCommitV1SnapshotData(cycleId);
  const normalized = receiptHash.trim().toLowerCase();
  const included = snapshot.receipts.includes(normalized);
  return {
    included,
    receiptHash: normalized,
    v1Hash,
    lockedAt,
    message: included
      ? "Tercatat! Suara keluarga Anda sudah masuk dalam hasil suara resmi yang dikunci."
      : "Kode tanda terima ini tidak ditemukan dalam daftar hasil suara tahun anggaran ini.",
  };
}
