import { GENESIS_HASH, type AuditChainEntryInput } from "@sandira/shared";
import { auditEntryHashInput } from "@sandira/engine/canonical";
import { sha256Hex } from "@/lib/crypto";
import { AUDIT_LABELS } from "@/lib/labels";

export type ChainVerification =
  | { valid: true; entryCount: number; headHash: string }
  | { valid: false; entryCount: number; brokenAtSeq: number; reason: string };

/**
 * Verifikasi mandiri di browser: rumus hash identik dengan verifyAuditChain di
 * @sandira/engine, tetapi memakai Web Crypto. Tidak menggantikan verifikasi server.
 */
export async function verifyChain(entries: readonly AuditChainEntryInput[]): Promise<ChainVerification> {
  const ordered = [...entries].sort((a, b) => a.seq - b.seq);
  let expectedPrev = GENESIS_HASH;
  for (let i = 0; i < ordered.length; i++) {
    const entry = ordered[i]!;
    if (entry.seq !== i + 1) {
      return { valid: false, entryCount: ordered.length, brokenAtSeq: entry.seq, reason: `Urutan catatan terputus pada nomor #${entry.seq}.` };
    }
    if (entry.prevHash !== expectedPrev) {
      return { valid: false, entryCount: ordered.length, brokenAtSeq: entry.seq, reason: `Kode pengunci pada catatan #${entry.seq} tidak tersambung dengan catatan sebelumnya.` };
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
        reason: `Isi catatan #${entry.seq} (${AUDIT_LABELS[entry.action]}) terdeteksi diubah setelah disimpan karena kode segelnya tidak lagi cocok.`,
      };
    }
    expectedPrev = entry.hash;
  }
  return { valid: true, entryCount: ordered.length, headHash: expectedPrev };
}

/** Simulasi orang dalam yang menambah 40 surat suara pada entri Commit V1 (salinan lokal saja). */
export function forgeOneEntry(entries: readonly AuditChainEntryInput[]): AuditChainEntryInput[] {
  const target = entries.find((e) => e.action === "V1_LOCKED") ?? entries[1];
  if (!target) return [...entries];
  const forged = { ...target, payload: { ...target.payload, ballotCount: Number(target.payload["ballotCount"] ?? 0) + 40, forged: true } };
  return entries.map((e) => (e.seq === target.seq ? forged : e));
}
