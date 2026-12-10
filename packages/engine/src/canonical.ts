import type { AppRole, AuditAction, Category, DiffSummaryDto, ItemKind } from "@sandira/shared";

/*
 * Modul kanonis tanpa dependensi Node.js (aman dipakai di browser maupun server).
 * Fungsi *HashInput menghasilkan string persis yang di-hash SHA-256 oleh hash.ts,
 * sehingga server (node:crypto) dan browser (Web Crypto) memakai rumus yang sama.
 */

/**
 * Mengubah nilai JavaScript menjadi JSON kanonis deterministik (Bagian 11.5):
 * - Kunci objek diurutkan leksikografis secara rekursif
 * - Tanpa spasi
 * - String dinormalisasi Unicode NFC
 * - Properti bernilai undefined diabaikan (selaras JSON.stringify)
 * - Angka harus finite (-0 dinormalisasi menjadi 0)
 */
export function canonicalJson(value: unknown): string {
  if (value === null) {
    return "null";
  }

  if (typeof value === "boolean") {
    return value ? "true" : "false";
  }

  if (typeof value === "number") {
    if (!Number.isFinite(value)) {
      throw new TypeError("canonicalJson menolak angka NaN atau Infinity.");
    }
    const normalizedNum = Object.is(value, -0) ? 0 : value;
    return JSON.stringify(normalizedNum);
  }

  if (typeof value === "string") {
    return JSON.stringify(value.normalize("NFC"));
  }

  if (typeof value === "bigint") {
    return JSON.stringify(Number(value));
  }

  if (Array.isArray(value)) {
    const serializedItems = value.map((item) =>
      item === undefined ? "null" : canonicalJson(item),
    );
    return `[${serializedItems.join(",")}]`;
  }

  if (value instanceof Date) {
    return JSON.stringify(value.toISOString());
  }

  if (typeof value === "object") {
    const record = value as Record<string, unknown>;
    const keys = Object.keys(record)
      .filter((k) => record[k] !== undefined)
      .sort();
    const pairs = keys.map((k) => `${JSON.stringify(k.normalize("NFC"))}:${canonicalJson(record[k])}`);
    return `{${pairs.join(",")}}`;
  }

  throw new TypeError(`Tipe data tidak didukung oleh canonicalJson: ${typeof value}`);
}

export interface ReceiptHashPayload {
  cycleId: string;
  voterTokenHash: string;
  allocations: ReadonlyArray<{ code: string; votes: number }>;
  submittedAt: string;
}

export function receiptHashInput(payload: ReceiptHashPayload): string {
  const sortedAllocs = [...payload.allocations]
    .filter((a) => a.votes > 0)
    .sort((a, b) => a.code.localeCompare(b.code, "en"))
    .map((a) => ({ code: a.code, votes: a.votes }));

  return canonicalJson({
    cycleId: payload.cycleId,
    voterTokenHash: payload.voterTokenHash,
    allocations: sortedAllocs,
    submittedAt: payload.submittedAt,
  });
}

export interface V1SnapshotProposal {
  code: string;
  title: string;
  category: Category;
  location: string;
  estBudget: number;
  totalVotes: number;
  voterCount: number;
  rank: number;
}

export interface V1SnapshotPayload {
  cycleId: string;
  region: string;
  year: number;
  lockedAt: string;
  creditQuota: number;
  ballotCount: number;
  proposals: readonly V1SnapshotProposal[];
  receipts: readonly string[];
}

export function buildCanonicalV1Snapshot(payload: V1SnapshotPayload) {
  const sortedProposals = [...payload.proposals]
    .sort((a, b) => a.rank - b.rank)
    .map((p) => ({
      code: p.code,
      title: p.title,
      category: p.category,
      location: p.location,
      estBudget: p.estBudget,
      totalVotes: p.totalVotes,
      voterCount: p.voterCount,
      rank: p.rank,
    }));

  const sortedReceipts = [...payload.receipts].sort();

  return {
    schema: "sandira.v1/1" as const,
    cycleId: payload.cycleId,
    region: payload.region,
    year: payload.year,
    lockedAt: payload.lockedAt,
    creditQuota: payload.creditQuota,
    ballotCount: payload.ballotCount,
    proposals: sortedProposals,
    receipts: sortedReceipts,
  };
}

export interface V2SnapshotItem {
  row: number;
  refCode: string | null;
  title: string;
  category: Category;
  location: string;
  budget: number;
  kind: ItemKind;
}

export interface V2SnapshotPayload {
  cycleId: string;
  revision: number;
  fileSha256: string;
  items: readonly V2SnapshotItem[];
}

export function buildCanonicalV2Snapshot(payload: V2SnapshotPayload) {
  const sortedItems = [...payload.items]
    .sort((a, b) => a.row - b.row)
    .map((item) => ({
      row: item.row,
      refCode: item.refCode ?? null,
      title: item.title,
      category: item.category,
      location: item.location,
      budget: item.budget,
      kind: item.kind,
    }));

  return {
    schema: "sandira.v2/1" as const,
    cycleId: payload.cycleId,
    revision: payload.revision,
    fileSha256: payload.fileSha256,
    items: sortedItems,
  };
}

export interface AuditHashPayload {
  seq: number;
  cycleId: string;
  action: AuditAction;
  entityType: string;
  entityId: string;
  actorRole: AppRole;
  payload: Record<string, unknown>;
  createdAt: string;
}

export function auditEntryHashInput(prevHash: string, entry: AuditHashPayload): string {
  const body = canonicalJson({
    seq: entry.seq,
    cycleId: entry.cycleId,
    action: entry.action,
    entityType: entry.entityType,
    entityId: entry.entityId,
    actorRole: entry.actorRole,
    payload: entry.payload,
    createdAt: entry.createdAt,
  });
  return prevHash + body;
}

export interface ReportHashPayload {
  reportId: string;
  cycleId: string;
  v1Hash: string;
  v2Hash: string;
  revision: number;
  summary: DiffSummaryDto;
  chainHeadHash: string;
  generatedAt: string;
}

export function reportHashInput(payload: ReportHashPayload): string {
  return canonicalJson({
    reportId: payload.reportId,
    cycleId: payload.cycleId,
    v1Hash: payload.v1Hash,
    v2Hash: payload.v2Hash,
    revision: payload.revision,
    summary: payload.summary,
    chainHeadHash: payload.chainHeadHash,
    generatedAt: payload.generatedAt,
  });
}
