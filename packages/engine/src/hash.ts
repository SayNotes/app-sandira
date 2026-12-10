import { createHash, createHmac } from "node:crypto";
import { GENESIS_HASH, type AuditChainEntryInput } from "@sandira/shared";
import {
  auditEntryHashInput,
  buildCanonicalV1Snapshot,
  buildCanonicalV2Snapshot,
  canonicalJson,
  receiptHashInput,
  reportHashInput,
  type AuditHashPayload,
  type ReceiptHashPayload,
  type ReportHashPayload,
  type V1SnapshotPayload,
  type V2SnapshotPayload,
} from "./canonical";

export * from "./canonical";

export function sha256Hex(input: string | Uint8Array): string {
  return createHash("sha256").update(input).digest("hex");
}

export function hmacSha256Hex(input: string, pepper: string): string {
  return createHmac("sha256", pepper).update(input).digest("hex");
}

export function computeReceiptHash(payload: ReceiptHashPayload): string {
  return sha256Hex(receiptHashInput(payload));
}

export function computeV1Hash(payload: V1SnapshotPayload): string {
  return sha256Hex(canonicalJson(buildCanonicalV1Snapshot(payload)));
}

export function computeV2Hash(payload: V2SnapshotPayload): string {
  return sha256Hex(canonicalJson(buildCanonicalV2Snapshot(payload)));
}

export function computeAuditEntryHash(prevHash: string, entry: AuditHashPayload): string {
  return sha256Hex(auditEntryHashInput(prevHash, entry));
}

export type AuditVerificationResult =
  | {
      valid: true;
      entryCount: number;
      headHash: string;
    }
  | {
      valid: false;
      entryCount: number;
      brokenAtSeq: number;
      reason: string;
    };

/**
 * Memverifikasi keutuhan seluruh rantai hash audit_log suatu siklus secara berurutan (Bagian 11.5).
 */
export function verifyAuditChain(
  entries: readonly AuditChainEntryInput[],
): AuditVerificationResult {
  if (entries.length === 0) {
    return {
      valid: true,
      entryCount: 0,
      headHash: GENESIS_HASH,
    };
  }

  const ordered = [...entries].sort((a, b) => a.seq - b.seq);
  let expectedPrevHash = GENESIS_HASH;

  for (let idx = 0; idx < ordered.length; idx++) {
    const entry = ordered[idx]!;
    const expectedSeq = idx + 1;

    if (entry.seq !== expectedSeq) {
      return {
        valid: false,
        entryCount: ordered.length,
        brokenAtSeq: entry.seq,
        reason: `Urutan entri audit terputus: mengharapkan seq ${expectedSeq}, tetapi menemukan seq ${entry.seq}.`,
      };
    }

    if (entry.prevHash !== expectedPrevHash) {
      return {
        valid: false,
        entryCount: ordered.length,
        brokenAtSeq: entry.seq,
        reason: `Rantai prev_hash pada entri #${entry.seq} tidak cocok dengan hash entri sebelumnya.`,
      };
    }

    const recomputed = computeAuditEntryHash(entry.prevHash, {
      seq: entry.seq,
      cycleId: entry.cycleId,
      action: entry.action,
      entityType: entry.entityType,
      entityId: entry.entityId,
      actorRole: entry.actorRole,
      payload: entry.payload,
      createdAt: entry.createdAt,
    });

    if (recomputed !== entry.hash) {
      return {
        valid: false,
        entryCount: ordered.length,
        brokenAtSeq: entry.seq,
        reason: `Hash entri #${entry.seq} (${entry.action}) tidak cocok; data entri telah diubah setelah dicatat.`,
      };
    }

    expectedPrevHash = entry.hash;
  }

  return {
    valid: true,
    entryCount: ordered.length,
    headHash: expectedPrevHash,
  };
}

export function computeReportHash(payload: ReportHashPayload): string {
  return sha256Hex(reportHashInput(payload));
}
