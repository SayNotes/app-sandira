import {
  GENESIS_HASH,
  SandiraError,
  type AppRole,
  type AuditAction,
  type AuditChainEntryInput,
} from "@sandira/shared";
import {
  computeAuditEntryHash,
  computeV1Hash,
  verifyAuditChain,
} from "@sandira/engine";
import {
  and,
  asc,
  auditLog,
  ballotSubmissions,
  budgetCycles,
  desc,
  eq,
  gt,
  proposalsV1,
  regions,
  sql,
  type SandiraDatabase,
} from "@sandira/db";
import { getReadyDb } from "../db-init";

export async function appendAuditEntryInTx(
  tx: SandiraDatabase,
  params: {
    cycleId: string;
    action: AuditAction;
    entityType: string;
    entityId: string;
    actorRole: AppRole;
    actorRef?: string | null;
    payload: Record<string, unknown>;
  },
): Promise<{ seq: number; hash: string; prevHash: string; createdAt: Date }> {
  // Kunci baris siklus agar nomor urut seq dalam satu siklus terjamin berurutan tanpa celah
  await tx.execute(
    sql`SELECT id FROM budget_cycles WHERE id = ${params.cycleId} FOR UPDATE`,
  );

  const latestRows = await tx
    .select({ seq: auditLog.seq, hash: auditLog.hash })
    .from(auditLog)
    .where(eq(auditLog.cycleId, params.cycleId))
    .orderBy(desc(auditLog.seq))
    .limit(1);

  const prevSeq = latestRows[0]?.seq ?? 0;
  const prevHash = latestRows[0]?.hash ?? GENESIS_HASH;
  const nextSeq = prevSeq + 1;
  const createdAt = new Date();
  const createdAtIso = createdAt.toISOString();

  const hash = computeAuditEntryHash(prevHash, {
    seq: nextSeq,
    cycleId: params.cycleId,
    action: params.action,
    entityType: params.entityType,
    entityId: params.entityId,
    actorRole: params.actorRole,
    payload: params.payload,
    createdAt: createdAtIso,
  });

  await tx.insert(auditLog).values({
    cycleId: params.cycleId,
    seq: nextSeq,
    action: params.action,
    entityType: params.entityType,
    entityId: params.entityId,
    actorRole: params.actorRole,
    actorRef: params.actorRef ?? null,
    payload: params.payload,
    prevHash,
    hash,
    createdAt,
  });

  return { seq: nextSeq, hash, prevHash, createdAt };
}

export async function listCycleAuditEntries(
  cycleId: string,
  afterSeq = 0,
  limit = 100,
) {
  const db = await getReadyDb();
  const rows = await db
    .select()
    .from(auditLog)
    .where(and(eq(auditLog.cycleId, cycleId), gt(auditLog.seq, afterSeq)))
    .orderBy(asc(auditLog.seq))
    .limit(Math.min(Math.max(limit, 1), 250));

  const items = rows.map((r) => ({
    seq: r.seq,
    cycleId: r.cycleId,
    action: r.action as AuditAction,
    entityType: r.entityType,
    entityId: r.entityId,
    actorRole: r.actorRole,
    payload: r.payload,
    prevHash: r.prevHash,
    hash: r.hash,
    createdAt: r.createdAt.toISOString(),
  }));

  const nextCursor = items.length > 0 ? items[items.length - 1]!.seq : null;
  return { items, nextCursor };
}

export async function verifyCycleHashIntegrity(cycleId: string) {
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

  const logs = await db
    .select()
    .from(auditLog)
    .where(eq(auditLog.cycleId, cycleId))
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

  const chainResult = verifyAuditChain(chainInputs);

  let v1HashValid: boolean | null = null;
  let recomputedV1Hash: string | null = null;

  if (cycle.v1Hash && cycle.v1LockedAt && region) {
    const props = await db
      .select()
      .from(proposalsV1)
      .where(eq(proposalsV1.cycleId, cycleId))
      .orderBy(asc(proposalsV1.rankOrder));

    const subs = await db
      .select({ receiptHash: ballotSubmissions.receiptHash })
      .from(ballotSubmissions)
      .where(eq(ballotSubmissions.cycleId, cycleId));

    const lockAudit = logs.find((l) => l.action === "V1_LOCKED");
    const recordedBallotCount =
      typeof lockAudit?.payload?.ballotCount === "number"
        ? (lockAudit.payload.ballotCount as number)
        : subs.length;

    recomputedV1Hash = computeV1Hash({
      cycleId: cycle.id,
      region: region.name,
      year: cycle.year,
      lockedAt: cycle.v1LockedAt.toISOString(),
      creditQuota: cycle.creditQuota,
      ballotCount: recordedBallotCount,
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

    v1HashValid = recomputedV1Hash === cycle.v1Hash;
  }

  const intact = chainResult.valid && (v1HashValid === null || v1HashValid);

  return {
    intact,
    statusLabel: intact ? "Aman & Utuh" : "Ada Perubahan Tidak Sah",
    chain: chainResult,
    v1Verification:
      cycle.v1Hash !== null
        ? {
            storedHash: cycle.v1Hash,
            recomputedHash: recomputedV1Hash,
            valid: Boolean(v1HashValid),
          }
        : null,
  };
}
