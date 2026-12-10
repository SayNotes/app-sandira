import type {
  AppRole,
  AuditChainEntryInput,
  BudgetItemV2Input,
  ClarificationStatus,
  CycleStatus,
  DiffComputationRow,
  DiffReasonDto,
  DiffSummaryDto,
  ProposalV1Input,
  RegionType,
} from "@sandira/shared";

export type CaseSlug = "sukamaju-2026" | "tembalang-2026" | "wanasari-2026";
export type StartStage = "DRAFT" | "VOTING" | "DIFFED";

export interface DemoRegion {
  name: string;
  type: RegionType;
  district: string;
  regency: string;
  ceilingBudget: number;
}

export interface DemoProposal extends ProposalV1Input {
  description: string;
  proposer: string;
  /** Suara simulasi dari surat suara warga lain (data studi kasus). */
  baseVotes: number;
  baseVoters: number;
}

export interface DemoBallot {
  allocations: Record<string, number>;
  receipt: string | null;
  submittedAt: string | null;
}

export interface DemoDiffRow extends DiffComputationRow {
  id: string;
  reasons: DiffReasonDto[];
  auditHash: string | null;
}

export interface DemoClarification {
  id: string;
  diffId: string;
  askerRole: AppRole;
  question: string;
  answer: string | null;
  status: ClarificationStatus;
  createdAt: string;
  answeredAt: string | null;
}

export interface DemoV1 {
  hash: string;
  lockedAt: string;
  ballotCount: number;
  receipts: string[];
}

export interface DemoV2 {
  items: BudgetItemV2Input[];
  hash: string;
  importedAt: string;
  fileName: string;
  fileSha256: string;
  revision: number;
}

export interface DemoReport {
  id: string;
  hash: string;
  generatedAt: string;
  v1Hash: string;
  v2Hash: string;
  revision: number;
  summary: DiffSummaryDto;
  chainHeadHash: string;
}

export interface DemoCycle {
  id: string;
  caseSlug: CaseSlug | null;
  region: DemoRegion;
  year: number;
  status: CycleStatus;
  creditQuota: number;
  /** Jumlah surat suara simulasi warga lain. */
  simulatedBallots: number;
  /** Suara simulasi yang baru "masuk" ketika voting dibuka (siklus mulai dari DRAFT). */
  pendingSeedVotes: Record<string, { votes: number; voters: number }> | null;
  proposals: DemoProposal[];
  ballot: DemoBallot;
  v1: DemoV1 | null;
  v2: DemoV2 | null;
  diff: DemoDiffRow[];
  clarifications: DemoClarification[];
  audit: AuditChainEntryInput[];
  /** Salinan entri asli saat demo "manipulasi data" aktif. */
  tamperBackup: AuditChainEntryInput | null;
  report: DemoReport | null;
  createdAt: string;
  updatedAt: string;
}

export interface DemoSession {
  role: AppRole;
  name: string;
}

export interface DemoState {
  version: 1;
  hydrated: boolean;
  session: DemoSession;
  cycles: Record<string, DemoCycle>;
}
