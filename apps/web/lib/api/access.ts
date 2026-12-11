import type { AppRole } from "@sandira/shared";

/*
 * Hak akses per aksi, disalin dari requireRole() di app/api (AGENTS.md bagian 5).
 * Server tetap penjaga utama; tabel ini hanya untuk menampilkan tombol yang relevan.
 */
export type Capability =
  | "proposal.edit"
  | "voting.open"
  | "vote"
  | "v1.lock"
  | "v2.upload"
  | "diff.review"
  | "reason.set"
  | "clarify.ask"
  | "clarify.answer"
  | "report.generate"
  | "report.publish"
  | "cycle.admin";

const MATRIX: Record<Capability, readonly AppRole[]> = {
  "proposal.edit": ["PERANGKAT", "ADMIN"],
  "voting.open": ["ADMIN"],
  vote: ["WARGA"],
  "v1.lock": ["ADMIN"],
  "v2.upload": ["PERANGKAT", "ADMIN"],
  "diff.review": ["AUDITOR", "ADMIN"],
  "reason.set": ["PERANGKAT", "ADMIN"],
  "clarify.ask": ["WARGA", "AUDITOR"],
  "clarify.answer": ["PERANGKAT", "ADMIN"],
  "report.generate": ["PERANGKAT", "ADMIN"],
  "report.publish": ["ADMIN"],
  "cycle.admin": ["ADMIN"],
};

/** Aksi yang server izinkan untuk peran apa pun selama sesi sandbox (lihat route lock-v1, reports, publish). */
const SANDBOX_OPEN: ReadonlySet<Capability> = new Set(["v1.lock", "report.generate", "report.publish"]);

export function can(role: AppRole, capability: Capability, isSandbox = false): boolean {
  if (isSandbox && SANDBOX_OPEN.has(capability)) return true;
  return MATRIX[capability].includes(role);
}

export function rolesFor(capability: Capability): readonly AppRole[] {
  return MATRIX[capability];
}
