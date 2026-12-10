import { describe, expect, it } from "vitest";
import { GENESIS_HASH, type AuditChainEntryInput } from "@sandira/shared";
import {
  canonicalJson,
  computeAuditEntryHash,
  computeReceiptHash,
  computeV1Hash,
  computeV2Hash,
  verifyAuditChain,
} from "../src/hash";
import {
  formatVoterToken,
  generateRawVoterToken,
  hashVoterToken,
  isValidVoterTokenFormat,
} from "../src/token";

describe("Hashing Kanonis, Rantai Audit & Token Pemilih", () => {
  it("menghasilkan canonicalJson yang identik walau urutan kunci objek berbeda", () => {
    const objA = {
      b: 2,
      a: "Desa Sukamaju",
      nested: { z: [1, 2, 3], m: true },
    };
    const objB = {
      nested: { m: true, z: [1, 2, 3] },
      a: "Desa Sukamaju",
      b: 2,
    };

    expect(canonicalJson(objA)).toBe(canonicalJson(objB));
  });

  it("mengubah v1_hash dan v2_hash apabila nominal berubah 1 rupiah saja", () => {
    const baseV1 = {
      cycleId: "00000000-0000-0000-0000-000000000001",
      region: "Desa Sukamaju",
      year: 2026,
      lockedAt: "2026-12-12T09:00:00.000Z",
      creditQuota: 100,
      ballotCount: 1,
      proposals: [
        {
          code: "USL-2026-001",
          title: "Perbaikan Drainase RW 03",
          category: "INFRASTRUKTUR" as const,
          location: "RW 03",
          estBudget: 180_000_000,
          totalVotes: 96,
          voterCount: 30,
          rank: 1,
        },
      ],
      receipts: [
        computeReceiptHash({
          cycleId: "00000000-0000-0000-0000-000000000001",
          voterTokenHash: "a".repeat(64),
          allocations: [{ code: "USL-2026-001", votes: 6 }],
          submittedAt: "2026-12-11T10:00:00.000Z",
        }),
      ],
    };

    const h1 = computeV1Hash(baseV1);
    const h1Repeat = computeV1Hash(baseV1);
    expect(h1).toBe(h1Repeat);
    expect(h1).toHaveLength(64);

    const tamperedV1 = {
      ...baseV1,
      proposals: [{ ...baseV1.proposals[0]!, estBudget: 180_000_001 }],
    };
    expect(computeV1Hash(tamperedV1)).not.toBe(h1);

    const baseV2 = {
      cycleId: baseV1.cycleId,
      revision: 1,
      fileSha256: "b".repeat(64),
      items: [
        {
          row: 1,
          refCode: "USL-2026-001",
          title: "Normalisasi Saluran Drainase RW 03",
          category: "INFRASTRUKTUR" as const,
          location: "RW 03",
          budget: 185_000_000,
          kind: "USULAN" as const,
        },
      ],
    };
    const v2HashA = computeV2Hash(baseV2);
    const v2HashB = computeV2Hash({
      ...baseV2,
      items: [{ ...baseV2.items[0]!, budget: 185_000_001 }],
    });
    expect(v2HashA).not.toBe(v2HashB);
  });

  it("memverifikasi rantai hash audit_log utuh dan mendeteksi manipulasi data mundur", () => {
    const cycleId = "00000000-0000-0000-0000-000000000001";
    const e1Payload = {
      seq: 1,
      cycleId,
      action: "CYCLE_CREATED" as const,
      entityType: "budget_cycle",
      entityId: cycleId,
      actorRole: "ADMIN" as const,
      payload: { year: 2026 },
      createdAt: "2026-12-10T01:00:00.000Z",
    };
    const h1 = computeAuditEntryHash(GENESIS_HASH, e1Payload);

    const e2Payload = {
      seq: 2,
      cycleId,
      action: "VOTING_OPENED" as const,
      entityType: "budget_cycle",
      entityId: cycleId,
      actorRole: "ADMIN" as const,
      payload: { proposalCount: 10 },
      createdAt: "2026-12-10T02:00:00.000Z",
    };
    const h2 = computeAuditEntryHash(h1, e2Payload);

    const chain: AuditChainEntryInput[] = [
      { ...e1Payload, prevHash: GENESIS_HASH, hash: h1 },
      { ...e2Payload, prevHash: h1, hash: h2 },
    ];

    const okResult = verifyAuditChain(chain);
    expect(okResult).toEqual({
      valid: true,
      entryCount: 2,
      headHash: h2,
    });

    // Ubah payload entri pertama tanpa mengubah hash
    const tamperedPayload: AuditChainEntryInput[] = [
      { ...chain[0]!, payload: { year: 2025 } },
      chain[1]!,
    ];
    const fail1 = verifyAuditChain(tamperedPayload);
    expect(fail1.valid).toBe(false);
    if (!fail1.valid) {
      expect(fail1.brokenAtSeq).toBe(1);
    }

    // Hapus entri pertama (seq langsung mulai dari 2)
    const deletedFirst = verifyAuditChain([chain[1]!]);
    expect(deletedFirst.valid).toBe(false);
    if (!deletedFirst.valid) {
      expect(deletedFirst.brokenAtSeq).toBe(2);
    }
  });

  it("membangkitkan token pemilih 12 karakter tanpa karakter ambigu O/0/I/1/L", () => {
    for (let i = 0; i < 25; i++) {
      const raw = generateRawVoterToken();
      expect(raw).toHaveLength(12);
      expect(/[0OI1L]/.test(raw)).toBe(false);
      const formatted = formatVoterToken(raw);
      expect(formatted).toMatch(/^[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{4}-[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{4}-[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{4}$/);
      expect(isValidVoterTokenFormat(formatted)).toBe(true);
    }

    const pepper = "pepper-rahasia-minimal-tiga-puluh-dua-byte";
    expect(hashVoterToken("ABCD-2345-EFGH", pepper)).toBe(
      hashVoterToken("abcd2345efgh", pepper),
    );
  });
});
