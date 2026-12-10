import {
  CREDIT_QUOTA,
  GENESIS_HASH,
  MAX_REASON_NOTE_LENGTH,
  MIN_REASON_NOTE_LENGTH,
  type AppRole,
  type AuditAction,
  type AuditChainEntryInput,
  type BallotAllocation,
  type BudgetItemV2Input,
  type DiffSummaryDto,
  type ReasonTag,
  type ReportVerificationOutcome,
} from "@sandira/shared";
import { rankProposals, validateBallot } from "@sandira/engine/qv";
import {
  computePolicyDiff,
  pairRowsManually,
  requiresOfficialReason,
  splitRejectedPair,
} from "@sandira/engine/diff";
import { computeDiffSummary } from "@sandira/engine/score";
import {
  auditEntryHashInput,
  buildCanonicalV1Snapshot,
  buildCanonicalV2Snapshot,
  canonicalJson,
  receiptHashInput,
  reportHashInput,
  type V1SnapshotPayload,
} from "@sandira/engine/canonical";
import { CASE_STUDIES } from "@sandira/seed-data/cases";
import { seedProposals, seedV2Csv, seedV2Items } from "./seed";
import { randomId, sha256Hex } from "@/lib/crypto";
import type {
  CaseSlug,
  DemoCycle,
  DemoDiffRow,
  DemoRegion,
  DemoReport,
  StartStage,
} from "./types";

export class DemoError extends Error {}

/* ------------------------------------------------------------------ peran */

export type Capability =
  | "manageCycle"
  | "editProposals"
  | "vote"
  | "lockV1"
  | "importV2"
  | "reviewMatch"
  | "setReason"
  | "askClarification"
  | "answerClarification"
  | "publish";

const CAPABILITIES: Record<Capability, readonly AppRole[]> = {
  manageCycle: ["ADMIN"],
  editProposals: ["PERANGKAT"],
  vote: ["WARGA"],
  lockV1: ["ADMIN"],
  importV2: ["PERANGKAT"],
  reviewMatch: ["AUDITOR"],
  setReason: ["PERANGKAT"],
  askClarification: ["WARGA"],
  answerClarification: ["PERANGKAT"],
  publish: ["ADMIN"],
};

export function can(role: AppRole, capability: Capability): boolean {
  return CAPABILITIES[capability].includes(role);
}

export function rolesFor(capability: Capability): readonly AppRole[] {
  return CAPABILITIES[capability];
}

/* ------------------------------------------------------------- turunan */

export function rankedProposals(cycle: DemoCycle) {
  return rankProposals(cycle.proposals);
}

export function latestReason(row: DemoDiffRow) {
  return row.reasons.length > 0 ? row.reasons[row.reasons.length - 1]! : null;
}

export function diffSummary(cycle: DemoCycle): DiffSummaryDto | null {
  if (cycle.diff.length === 0) return null;
  return computeDiffSummary(
    cycle.proposals,
    cycle.diff.map((row) => ({ ...row, reasonTag: latestReason(row)?.tag ?? null })),
  );
}

export function needsReason(row: DemoDiffRow): boolean {
  return requiresOfficialReason(row.diffStatus) && !latestReason(row);
}

export function creditsUsed(allocations: Record<string, number>): number {
  return Object.values(allocations).reduce((sum, v) => sum + v * v, 0);
}

/* ------------------------------------------------------------ jejak audit */

export async function appendAudit(
  cycle: DemoCycle,
  action: AuditAction,
  entityType: string,
  entityId: string,
  actorRole: AppRole,
  payload: Record<string, unknown>,
  createdAt: string = new Date().toISOString(),
): Promise<{ audit: AuditChainEntryInput[]; hash: string }> {
  const prev = cycle.audit[cycle.audit.length - 1];
  const prevHash = prev ? prev.hash : GENESIS_HASH;
  const seq = cycle.audit.length + 1;
  const body = { seq, cycleId: cycle.id, action, entityType, entityId, actorRole, payload, createdAt };
  const hash = await sha256Hex(auditEntryHashInput(prevHash, body));
  return { audit: [...cycle.audit, { ...body, prevHash, hash }], hash };
}

export type ChainVerification =
  | { valid: true; entryCount: number; headHash: string }
  | { valid: false; entryCount: number; brokenAtSeq: number; reason: string };

/** Versi async dari verifyAuditChain di @sandira/engine (rumus hash identik). */
export async function verifyChain(entries: readonly AuditChainEntryInput[]): Promise<ChainVerification> {
  const ordered = [...entries].sort((a, b) => a.seq - b.seq);
  let expectedPrev = GENESIS_HASH;
  for (let i = 0; i < ordered.length; i++) {
    const entry = ordered[i]!;
    if (entry.seq !== i + 1) {
      return { valid: false, entryCount: ordered.length, brokenAtSeq: entry.seq, reason: `Urutan entri terputus di #${entry.seq}.` };
    }
    if (entry.prevHash !== expectedPrev) {
      return { valid: false, entryCount: ordered.length, brokenAtSeq: entry.seq, reason: `prev_hash entri #${entry.seq} tidak cocok dengan hash entri sebelumnya.` };
    }
    const recomputed = await sha256Hex(
      auditEntryHashInput(entry.prevHash, {
        seq: entry.seq,
        cycleId: entry.cycleId,
        action: entry.action,
        entityType: entry.entityType,
        entityId: entry.entityId,
        actorRole: entry.actorRole,
        payload: entry.payload,
        createdAt: entry.createdAt,
      }),
    );
    if (recomputed !== entry.hash) {
      return {
        valid: false,
        entryCount: ordered.length,
        brokenAtSeq: entry.seq,
        reason: `Isi entri #${entry.seq} (${entry.action}) berubah setelah dicatat: hash tidak lagi cocok.`,
      };
    }
    expectedPrev = entry.hash;
  }
  return { valid: true, entryCount: ordered.length, headHash: expectedPrev };
}

/* ---------------------------------------------------------- Commit V1 */

export function v1SnapshotPayload(cycle: DemoCycle, lockedAt: string, ballotCount: number, receipts: string[]): V1SnapshotPayload {
  return {
    cycleId: cycle.id,
    region: cycle.region.name,
    year: cycle.year,
    lockedAt,
    creditQuota: cycle.creditQuota,
    ballotCount,
    proposals: rankedProposals(cycle).map((p) => ({
      code: p.code,
      title: p.title,
      category: p.category,
      location: p.locationTag,
      estBudget: p.estBudget,
      totalVotes: p.qvTotalVotes,
      voterCount: p.qvVoterCount,
      rank: p.rankOrder,
    })),
    receipts,
  };
}

export function v1CanonicalJson(cycle: DemoCycle): string | null {
  if (!cycle.v1) return null;
  return canonicalJson(
    buildCanonicalV1Snapshot(v1SnapshotPayload(cycle, cycle.v1.lockedAt, cycle.v1.ballotCount, cycle.v1.receipts)),
  );
}

export async function recomputeV1Hash(cycle: DemoCycle): Promise<string | null> {
  const json = v1CanonicalJson(cycle);
  return json ? sha256Hex(json) : null;
}

/* ------------------------------------------------------------ pembangun */

function emptyCycle(id: string, caseSlug: CaseSlug | null, region: DemoRegion, year: number, createdAt: string): DemoCycle {
  return {
    id,
    caseSlug,
    region,
    year,
    status: "DRAFT",
    creditQuota: CREDIT_QUOTA,
    simulatedBallots: 0,
    pendingSeedVotes: null,
    proposals: [],
    ballot: { allocations: {}, receipt: null, submittedAt: null },
    v1: null,
    v2: null,
    diff: [],
    clarifications: [],
    audit: [],
    tamperBackup: null,
    report: null,
    createdAt,
    updatedAt: createdAt,
  };
}

/** Siklus kustom buatan Admin (mulai dari DRAFT, tanpa data simulasi). */
export async function createCustomCycle(region: DemoRegion, year: number): Promise<DemoCycle> {
  const now = new Date().toISOString();
  const id = randomId("siklus");
  const cycle = emptyCycle(id, null, region, year, now);
  const { audit } = await appendAudit(cycle, "CYCLE_CREATED", "budget_cycle", id, "ADMIN", {
    region: region.name,
    year,
    creditQuota: CREDIT_QUOTA,
  }, now);
  return { ...cycle, audit };
}

/** Membangun siklus studi kasus sampai tahap tertentu, lengkap dengan rantai audit. */
export async function buildCaseCycle(caseSlug: CaseSlug, stage: StartStage): Promise<DemoCycle> {
  const def = CASE_STUDIES.find((c) => c.slug === caseSlug);
  if (!def) throw new DemoError(`Studi kasus "${caseSlug}" tidak ditemukan.`);

  const now = Date.now();
  const at = (minutesAgo: number) => new Date(now - minutesAgo * 60_000).toISOString();
  let cycle = emptyCycle(caseSlug, caseSlug, { ...def.region }, def.year, at(2 * 24 * 60));

  let step = await appendAudit(cycle, "CYCLE_CREATED", "budget_cycle", cycle.id, "ADMIN", {
    region: def.region.name,
    year: def.year,
    creditQuota: CREDIT_QUOTA,
  }, at(2 * 24 * 60));
  cycle = { ...cycle, audit: step.audit, proposals: seedProposals(caseSlug, false) };

  if (stage === "DRAFT") {
    const pending: Record<string, { votes: number; voters: number }> = {};
    for (const p of def.proposalsV1) pending[p.code.toLowerCase()] = { votes: p.qvTotalVotes, voters: p.qvVoterCount };
    return { ...cycle, pendingSeedVotes: pending, simulatedBallots: def.simulatedBallotCount };
  }

  cycle = { ...cycle, status: "VOTING", proposals: seedProposals(caseSlug, true), simulatedBallots: def.simulatedBallotCount };
  step = await appendAudit(cycle, "VOTING_OPENED", "budget_cycle", cycle.id, "ADMIN", { proposals: cycle.proposals.length }, at(2 * 24 * 60 - 10));
  cycle = { ...cycle, audit: step.audit };

  const syntheticReceipt = await sha256Hex(canonicalJson({ cycleId: cycle.id, simulated: true, ballots: def.simulatedBallotCount }));
  step = await appendAudit(cycle, "BALLOT_SUBMITTED", "ballot_submission", syntheticReceipt, "WARGA", {
    simulated: true,
    ballots: def.simulatedBallotCount,
    receipt: syntheticReceipt,
  }, at(90));
  cycle = { ...cycle, audit: step.audit };

  if (stage === "VOTING") return { ...cycle, updatedAt: at(90) };

  cycle = await lockV1(cycle, "ADMIN", at(60), [syntheticReceipt]);
  const csv = seedV2Csv(caseSlug);
  cycle = await importV2(cycle, "PERANGKAT", {
    items: seedV2Items(caseSlug),
    fileName: `${caseSlug}-v2.csv`,
    fileSha256: await sha256Hex(csv),
  }, at(45));
  return cycle;
}

/* ------------------------------------------------------------ aksi tahap */

export async function openVoting(cycle: DemoCycle, role: AppRole): Promise<DemoCycle> {
  if (cycle.status !== "DRAFT") throw new DemoError("Voting hanya bisa dibuka dari status DRAFT.");
  if (cycle.proposals.length < 2) throw new DemoError("Minimal 2 usulan diperlukan sebelum voting dibuka.");
  let proposals = cycle.proposals;
  if (cycle.pendingSeedVotes) {
    const seed = cycle.pendingSeedVotes;
    proposals = proposals.map((p) => {
      const s = seed[p.id];
      return s ? { ...p, baseVotes: s.votes, baseVoters: s.voters, qvTotalVotes: s.votes, qvVoterCount: s.voters } : p;
    });
  }
  let next: DemoCycle = { ...cycle, status: "VOTING", proposals, pendingSeedVotes: null };
  const step = await appendAudit(next, "VOTING_OPENED", "budget_cycle", cycle.id, role, { proposals: proposals.length });
  next = { ...next, audit: step.audit };
  if (cycle.pendingSeedVotes && cycle.simulatedBallots > 0) {
    const receipt = await sha256Hex(canonicalJson({ cycleId: cycle.id, simulated: true, ballots: cycle.simulatedBallots }));
    const sim = await appendAudit(next, "BALLOT_SUBMITTED", "ballot_submission", receipt, "WARGA", {
      simulated: true,
      ballots: cycle.simulatedBallots,
      receipt,
    });
    next = { ...next, audit: sim.audit };
  }
  return touch(next);
}

export async function submitBallot(cycle: DemoCycle, allocations: Record<string, number>): Promise<DemoCycle> {
  if (cycle.status !== "VOTING") throw new DemoError("Voting sedang tidak dibuka.");
  const allocs: BallotAllocation[] = cycle.proposals.map((p) => ({ proposalId: p.id, votes: allocations[p.id] ?? 0 }));
  // Validasi deterministik yang sama dengan server (SKPL-F-05).
  const result = validateBallot(allocs, cycle.creditQuota, new Set(cycle.proposals.map((p) => p.id)));
  const clean: Record<string, number> = {};
  for (const a of result.nonZeroAllocations) clean[a.proposalId] = a.votes;

  const proposals = cycle.proposals.map((p) => {
    const mine = clean[p.id] ?? 0;
    return { ...p, qvTotalVotes: p.baseVotes + mine, qvVoterCount: p.baseVoters + (mine > 0 ? 1 : 0) };
  });
  const submittedAt = new Date().toISOString();
  const voterTokenHash = await sha256Hex(`demo-voter:${cycle.id}`);
  const receipt = await sha256Hex(
    receiptHashInput({
      cycleId: cycle.id,
      voterTokenHash,
      allocations: result.nonZeroAllocations.map((a) => ({
        code: cycle.proposals.find((p) => p.id === a.proposalId)!.code,
        votes: a.votes,
      })),
      submittedAt,
    }),
  );
  const next: DemoCycle = { ...cycle, proposals, ballot: { allocations: clean, receipt, submittedAt } };
  const step = await appendAudit(next, "BALLOT_SUBMITTED", "ballot_submission", receipt, "WARGA", {
    receipt,
    credits: result.credits,
    revision: cycle.ballot.receipt ? "UBAH" : "BARU",
  }, submittedAt);
  return touch({ ...next, audit: step.audit });
}

export async function lockV1(cycle: DemoCycle, role: AppRole, lockedAt = new Date().toISOString(), seedReceipts?: string[]): Promise<DemoCycle> {
  if (cycle.status !== "VOTING") throw new DemoError("Commit V1 hanya bisa dikunci saat status VOTING.");
  const receipts = seedReceipts ?? [
    ...cycle.audit
      .filter((e) => e.action === "BALLOT_SUBMITTED" && e.payload["simulated"] === true)
      .map((e) => String(e.payload["receipt"])),
    ...(cycle.ballot.receipt ? [cycle.ballot.receipt] : []),
  ];
  const ballotCount = cycle.simulatedBallots + (cycle.ballot.receipt ? 1 : 0);
  const ranked: DemoCycle = { ...cycle, proposals: rankedProposals(cycle) };
  const hash = await sha256Hex(canonicalJson(buildCanonicalV1Snapshot(v1SnapshotPayload(ranked, lockedAt, ballotCount, receipts))));
  let next: DemoCycle = { ...ranked, status: "LOCKED", v1: { hash, lockedAt, ballotCount, receipts } };
  const step = await appendAudit(next, "V1_LOCKED", "budget_cycle", cycle.id, role, { v1Hash: hash, ballotCount }, lockedAt);
  next = { ...next, audit: step.audit };
  return touch(next, lockedAt);
}

export interface V2ImportInput {
  items: BudgetItemV2Input[];
  fileName: string;
  fileSha256: string;
}

export async function importV2(cycle: DemoCycle, role: AppRole, input: V2ImportInput, importedAt = new Date().toISOString()): Promise<DemoCycle> {
  if (cycle.status !== "LOCKED" && cycle.status !== "DIFFED") {
    throw new DemoError("APBDes final (V2) hanya bisa diunggah setelah Commit V1 dikunci.");
  }
  if (input.items.length === 0) throw new DemoError("File V2 tidak memuat baris anggaran yang sah.");
  const revision = (cycle.v2?.revision ?? 0) + 1;
  const v2Hash = await sha256Hex(
    canonicalJson(
      buildCanonicalV2Snapshot({
        cycleId: cycle.id,
        revision,
        fileSha256: input.fileSha256,
        items: input.items.map((i) => ({
          row: i.sourceRow,
          refCode: i.refCode ?? null,
          title: i.title,
          category: i.category,
          location: i.locationTag,
          budget: i.finalBudget,
          kind: i.kind,
        })),
      }),
    ),
  );
  let next: DemoCycle = {
    ...cycle,
    v2: { items: input.items, hash: v2Hash, importedAt, fileName: input.fileName, fileSha256: input.fileSha256, revision },
  };
  let step = await appendAudit(next, "V2_IMPORTED", "v2_import", `${cycle.id}:rev:${revision}`, role, {
    revision,
    v2Hash,
    rows: input.items.length,
    fileName: input.fileName,
  }, importedAt);
  next = { ...next, audit: step.audit };

  const rows = computePolicyDiff(next.proposals, input.items);
  const diff: DemoDiffRow[] = rows.map((r, i) => ({ ...r, id: `d${revision}-${i + 1}`, reasons: [], auditHash: null }));
  next = { ...next, diff, clarifications: [], report: null, status: "DIFFED" };
  const summary = diffSummary(next)!;
  step = await appendAudit(next, "DIFF_COMPUTED", "budget_cycle", cycle.id, role, {
    revision,
    alignmentScore: summary.alignmentScore,
    counts: { ...summary.counts },
    pendingReview: summary.pendingReview,
  }, importedAt);
  next = { ...next, audit: step.audit, diff: diff.map((d) => ({ ...d, auditHash: step.hash })) };
  return touch(next, importedAt);
}

/* ------------------------------------------------------- aksi per baris */

function replaceRow(cycle: DemoCycle, id: string, updater: (row: DemoDiffRow) => DemoDiffRow): DemoCycle {
  return { ...cycle, diff: cycle.diff.map((r) => (r.id === id ? updater(r) : r)) };
}

function findRow(cycle: DemoCycle, id: string): DemoDiffRow {
  const row = cycle.diff.find((r) => r.id === id);
  if (!row) throw new DemoError("Baris diff tidak ditemukan.");
  return row;
}

function assertReviewable(cycle: DemoCycle) {
  if (cycle.status !== "DIFFED") throw new DemoError("Telaah pencocokan hanya bisa dilakukan saat status DIFFED.");
}

export async function confirmMatch(cycle: DemoCycle, id: string, role: AppRole): Promise<DemoCycle> {
  assertReviewable(cycle);
  const row = findRow(cycle, id);
  if (row.reviewState !== "PENDING") throw new DemoError("Pasangan ini tidak sedang menunggu konfirmasi.");
  let next = replaceRow(cycle, id, (r) => ({ ...r, reviewState: "CONFIRMED" }));
  const step = await appendAudit(next, "MATCH_CONFIRMED", "diff_result", id, role, { v1Id: row.v1Id, v2Id: row.v2Id, confidence: row.matchConfidence });
  next = replaceRow({ ...next, audit: step.audit }, id, (r) => ({ ...r, auditHash: step.hash }));
  return touch(next);
}

export async function rejectMatch(cycle: DemoCycle, id: string, role: AppRole): Promise<DemoCycle> {
  assertReviewable(cycle);
  const row = findRow(cycle, id);
  if (!row.v1Id || !row.v2Id) throw new DemoError("Hanya pasangan V1–V2 yang bisa ditolak.");
  const kind = cycle.v2?.items.find((i) => i.id === row.v2Id)?.kind ?? "USULAN";
  const [dropped, unmatched] = splitRejectedPair(row, kind);
  const idx = cycle.diff.findIndex((r) => r.id === id);
  const rows = [...cycle.diff];
  rows.splice(idx, 1, { ...dropped, id: `${id}-v1`, reasons: [], auditHash: null }, { ...unmatched, id: `${id}-v2`, reasons: [], auditHash: null });
  let next: DemoCycle = { ...cycle, diff: rows };
  const step = await appendAudit(next, "MATCH_REJECTED", "diff_result", id, role, { v1Id: row.v1Id, v2Id: row.v2Id });
  next = { ...next, audit: step.audit };
  next = replaceRow(replaceRow(next, `${id}-v1`, (r) => ({ ...r, auditHash: step.hash })), `${id}-v2`, (r) => ({ ...r, auditHash: step.hash }));
  return touch(next);
}

export async function manualMatch(cycle: DemoCycle, droppedId: string, injectedId: string, role: AppRole): Promise<DemoCycle> {
  assertReviewable(cycle);
  const dropped = findRow(cycle, droppedId);
  const injected = findRow(cycle, injectedId);
  if (dropped.diffStatus !== "DROPPED" || injected.diffStatus !== "INJECTED") {
    throw new DemoError("Pasangan manual hanya untuk baris Dicoret dan baris Sisipan.");
  }
  const paired = pairRowsManually(dropped, injected);
  const newId = `${droppedId}+${injectedId}`;
  const rows = cycle.diff
    .filter((r) => r.id !== injectedId)
    .map((r) => (r.id === droppedId ? { ...paired, id: newId, reasons: [], auditHash: null } : r));
  let next: DemoCycle = { ...cycle, diff: rows };
  const step = await appendAudit(next, "MATCH_MANUAL", "diff_result", newId, role, { v1Id: dropped.v1Id, v2Id: injected.v2Id });
  next = replaceRow({ ...next, audit: step.audit }, newId, (r) => ({ ...r, auditHash: step.hash }));
  return touch(next);
}

export interface ReasonInput {
  tag: ReasonTag;
  note: string;
  link: string;
}

export async function setReason(cycle: DemoCycle, id: string, input: ReasonInput, role: AppRole, actorName: string): Promise<DemoCycle> {
  if (cycle.status !== "DIFFED" && cycle.status !== "PUBLISHED") throw new DemoError("Alasan hanya bisa diisi setelah perbandingan selesai.");
  const row = findRow(cycle, id);
  if (!requiresOfficialReason(row.diffStatus)) throw new DemoError("Baris ini tidak memerlukan alasan resmi.");
  const note = input.note.trim();
  if (note.length < MIN_REASON_NOTE_LENGTH) throw new DemoError(`Catatan minimal ${MIN_REASON_NOTE_LENGTH} karakter agar alasan bisa dipahami warga.`);
  if (note.length > MAX_REASON_NOTE_LENGTH) throw new DemoError(`Catatan maksimal ${MAX_REASON_NOTE_LENGTH} karakter.`);
  const link = input.link.trim();
  if (link && !/^https?:\/\//i.test(link)) throw new DemoError("Tautan berita acara harus diawali http:// atau https://");
  const version = row.reasons.length + 1;
  const updatedAt = new Date().toISOString();
  let next = replaceRow(cycle, id, (r) => ({
    ...r,
    reasons: [...r.reasons, { tag: input.tag, note, link: link || null, version, updatedAt, updatedByName: actorName }],
  }));
  const step = await appendAudit(next, "REASON_SET", "diff_result", id, role, { tag: input.tag, version, noteSha256: await sha256Hex(note) }, updatedAt);
  next = replaceRow({ ...next, audit: step.audit }, id, (r) => ({ ...r, auditHash: step.hash }));
  return touch(next, updatedAt);
}

export async function askClarification(cycle: DemoCycle, diffId: string, question: string, role: AppRole): Promise<DemoCycle> {
  findRow(cycle, diffId);
  const q = question.trim();
  if (q.length < 10) throw new DemoError("Pertanyaan minimal 10 karakter.");
  const createdAt = new Date().toISOString();
  const id = randomId("klar");
  let next: DemoCycle = {
    ...cycle,
    clarifications: [...cycle.clarifications, { id, diffId, askerRole: role, question: q, answer: null, status: "OPEN", createdAt, answeredAt: null }],
  };
  const step = await appendAudit(next, "CLARIFICATION_ASKED", "clarification", id, role, { diffId }, createdAt);
  next = { ...next, audit: step.audit };
  return touch(next, createdAt);
}

export async function answerClarification(cycle: DemoCycle, clarId: string, answer: string, role: AppRole): Promise<DemoCycle> {
  const a = answer.trim();
  if (a.length < 10) throw new DemoError("Jawaban minimal 10 karakter.");
  const answeredAt = new Date().toISOString();
  let next: DemoCycle = {
    ...cycle,
    clarifications: cycle.clarifications.map((c) => (c.id === clarId ? { ...c, answer: a, status: "ANSWERED", answeredAt } : c)),
  };
  const step = await appendAudit(next, "CLARIFICATION_ANSWERED", "clarification", clarId, role, {}, answeredAt);
  next = { ...next, audit: step.audit };
  return touch(next, answeredAt);
}

/* ---------------------------------------------------------- Berita Acara */

export function publishBlockers(cycle: DemoCycle): string[] {
  const summary = diffSummary(cycle);
  const out: string[] = [];
  if (cycle.status !== "DIFFED") out.push("Siklus harus berstatus DIFFED (V1 dan V2 sudah dibandingkan).");
  if (summary && summary.pendingReview > 0) out.push(`${summary.pendingReview} pasangan masih menunggu konfirmasi Auditor.`);
  if (summary && summary.missingReason > 0) out.push(`${summary.missingReason} baris belum memiliki alasan resmi.`);
  return out;
}

export function reportPayload(cycle: DemoCycle, report: Omit<DemoReport, "hash">) {
  return reportHashInput({
    reportId: report.id,
    cycleId: cycle.id,
    v1Hash: report.v1Hash,
    v2Hash: report.v2Hash,
    revision: report.revision,
    summary: report.summary,
    chainHeadHash: report.chainHeadHash,
    generatedAt: report.generatedAt,
  });
}

export async function publishReport(cycle: DemoCycle, role: AppRole): Promise<DemoCycle> {
  const blockers = publishBlockers(cycle);
  if (blockers.length > 0) throw new DemoError(blockers[0]!);
  if (!cycle.v1 || !cycle.v2) throw new DemoError("Commit V1 dan V2 wajib ada.");
  const generatedAt = new Date().toISOString();
  const prefix = cycle.region.name.replace(/^(Desa|Kelurahan)\s+/i, "").slice(0, 4).toUpperCase();
  const draft: Omit<DemoReport, "hash"> = {
    id: `BA-${prefix}-${cycle.year}-${randomId("x").slice(2, 6).toUpperCase()}`,
    generatedAt,
    v1Hash: cycle.v1.hash,
    v2Hash: cycle.v2.hash,
    revision: cycle.v2.revision,
    summary: diffSummary(cycle)!,
    chainHeadHash: cycle.audit[cycle.audit.length - 1]?.hash ?? GENESIS_HASH,
  };
  const hash = await sha256Hex(reportPayload(cycle, draft));
  let next: DemoCycle = { ...cycle, report: { ...draft, hash } };
  let step = await appendAudit(next, "REPORT_GENERATED", "report", draft.id, role, { reportHash: hash }, generatedAt);
  next = { ...next, audit: step.audit };
  step = await appendAudit(next, "CYCLE_PUBLISHED", "budget_cycle", cycle.id, role, { reportId: draft.id }, generatedAt);
  return touch({ ...next, audit: step.audit, status: "PUBLISHED" }, generatedAt);
}

export async function verifyReport(cycle: DemoCycle): Promise<ReportVerificationOutcome> {
  const report = cycle.report;
  if (!report) return "INVALID";
  const { hash, ...rest } = report;
  const recomputed = await sha256Hex(reportPayload(cycle, rest));
  if (recomputed !== hash) return "INVALID";
  const chain = await verifyChain(cycle.audit);
  if (!chain.valid) return "INVALID";
  const publishedSeq = cycle.audit.find((e) => e.action === "CYCLE_PUBLISHED")?.seq ?? cycle.audit.length;
  return cycle.audit.length > publishedSeq ? "VALID_OUTDATED" : "VALID_INTACT";
}

/* --------------------------------------------------------- demo manipulasi */

export function tamperOneEntry(cycle: DemoCycle): DemoCycle {
  if (cycle.tamperBackup || cycle.audit.length < 3) return cycle;
  const target = cycle.audit.find((e) => e.action === "V1_LOCKED") ?? cycle.audit[1]!;
  const forged = { ...target, payload: { ...target.payload, ballotCount: Number(target.payload["ballotCount"] ?? 0) + 40, forged: true } };
  return { ...cycle, tamperBackup: target, audit: cycle.audit.map((e) => (e.seq === target.seq ? forged : e)) };
}

export function restoreTamper(cycle: DemoCycle): DemoCycle {
  if (!cycle.tamperBackup) return cycle;
  const original = cycle.tamperBackup;
  return { ...cycle, tamperBackup: null, audit: cycle.audit.map((e) => (e.seq === original.seq ? original : e)) };
}

function touch(cycle: DemoCycle, at = new Date().toISOString()): DemoCycle {
  return { ...cycle, updatedAt: at };
}
