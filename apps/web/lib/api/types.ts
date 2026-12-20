import type {
  AuditChainEntryInput,
  BudgetCycleDto,
  Category,
  ClarificationDto,
  ColumnMapping,
  CycleStatus,
  DiffRowViewDto,
  DiffSummaryDto,
  ImportRowError,
  ImportRowWarning,
  ItemKind,
  ReportVerificationOutcome,
  RegionDto,
  RegionType,
  SessionIdentity,
} from "@sandira/shared";
import type { AlignmentVotes } from "@sandira/engine/score";

/* Bentuk respons Route Handlers di app/api (lihat lib/services/*). */

export interface SessionState {
  session: SessionIdentity;
  sandboxEnabled: boolean;
}

export interface ReportListItem {
  id: string;
  reportNumber: string;
  v2Revision: number;
  reportHash: string;
  chainHeadHash: string;
  generatedAt: string;
}

export interface CycleSummary extends BudgetCycleDto {
  region: RegionDto;
  stats: { proposalCount: number; ballotCount: number; tokenCount: number };
  reports: ReportListItem[];
}

export interface ProposalDto {
  id: string;
  cycleId: string;
  code: string;
  title: string;
  description: string | null;
  category: Category;
  locationTag: string;
  estBudget: number;
  proposer: string | null;
  qvTotalVotes: number;
  qvVoterCount: number;
  rankOrder: number | null;
  createdAt: string;
}

export interface ProposalInput {
  title: string;
  description?: string | null;
  category: Category;
  locationTag: string;
  estBudget: number;
  proposer?: string | null;
  code?: string;
}

export interface LeaderboardItem {
  id: string;
  rank: number;
  code: string;
  title: string;
  category: Category;
  locationTag: string;
  estBudget: number;
  totalVotes: number;
  voterCount: number;
}

export interface Leaderboard {
  cycleId: string;
  status: CycleStatus;
  ballotCount: number;
  updatedAt: string;
  items: LeaderboardItem[];
}

export interface BallotState {
  cycleId: string;
  quota: number;
  creditsSpent: number;
  creditsRemaining: number;
  receiptHash: string | null;
  submittedAt: string | null;
  allocations: { proposalId: string; votes: number }[];
}

export interface VoteResult {
  creditsSpent: number;
  creditsRemaining: number;
  receiptHash: string;
  submittedAt: string;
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

export interface V1Data {
  v1Hash: string;
  lockedAt: string;
  ballotCount: number;
  snapshot: {
    schema: string;
    cycleId: string;
    region: string;
    year: number;
    lockedAt: string;
    creditQuota: number;
    ballotCount: number;
    proposals: V1SnapshotProposal[];
    receipts: string[];
  };
}

export interface CategoryBreakdown {
  category: Category;
  label: string;
  budgetV1: number;
  budgetV2: number;
}

export interface DiffView {
  revision: number;
  availableRevisions: number[];
  cycleStatus: CycleStatus;
  v1Hash: string | null;
  v2Hash: string | null;
  summary: DiffSummaryDto | null;
  alignmentVotes: AlignmentVotes | null;
  categoryBreakdown: CategoryBreakdown[];
  rows: DiffRowViewDto[];
}

export interface DiffHistoryEntry {
  seq: number;
  action: string;
  actorRole: string;
  payload: Record<string, unknown>;
  hash: string;
  createdAt: string;
}

export interface DiffHistory {
  diffId: string;
  history: DiffHistoryEntry[];
  clarifications: ClarificationDto[];
}

export interface AuditPage {
  items: AuditChainEntryInput[];
  nextCursor: number | null;
}

export interface AuditVerification {
  intact: boolean;
  statusLabel: string;
  chain:
    | { valid: true; entryCount: number; headHash: string }
    | { valid: false; entryCount: number; brokenAtSeq: number; reason: string };
  v1Verification: { valid: boolean; storedHash: string; recomputedHash: string | null } | null;
}

export interface V2PreviewRow {
  sourceRow: number;
  refCode: string | null;
  title: string;
  category: Category;
  categoryInferred: boolean;
  locationTag: string;
  finalBudget: number;
  kind: ItemKind;
  fundingSource: string | null;
  raw: Record<string, string>;
}

export interface V2Preview {
  uploadKey: string;
  fileName: string;
  headers: string[];
  detectedMapping: Partial<ColumnMapping>;
  effectiveMapping: Partial<ColumnMapping>;
  rowCount: number;
  previewRows: V2PreviewRow[];
  errors: ImportRowError[];
  warnings: ImportRowWarning[];
  skippedRows: { row: number; reason: string }[];
}

export interface V2CommitResult {
  revision: number;
  v2Hash: string;
  rowsImported: number;
  diffSummary: Record<string, number>;
}

export interface ReportCreated {
  reportId: string;
  reportNumber: string;
  reportHash: string;
  chainHeadHash: string;
  generatedAt: string;
}

export interface ReportVerify {
  outcome: ReportVerificationOutcome;
  reason: string;
  report: {
    id: string;
    cycleId: string;
    reportNumber: string;
    reportHash: string;
    chainHeadHash: string;
    generatedAt: string;
    payload: {
      regionName: string;
      regionType: RegionType;
      district: string | null;
      regency: string | null;
      year: number;
      v1Hash: string;
      v2Hash: string;
      v1LockedAt: string;
      v2Revision: number;
      ballotCount: number;
      reportNumber: string;
      diffSummary: DiffSummaryDto;
      rows: unknown[];
      openClarifications: unknown[];
    };
  } | null;
  subsequentEntries: AuditChainEntryInput[];
  latestReportId: string | null;
}

export interface PublicCycleItem {
  id: string;
  regionId: string;
  regionName: string;
  regionType: RegionType;
  district: string | null;
  regency: string | null;
  ceilingBudget: number;
  year: number;
  status: CycleStatus;
  creditQuota: number;
  v1Hash: string | null;
  v2Hash: string | null;
  v2Revision: number;
  alignmentScore: number | null;
  /** Berita Acara terbaru; hanya terisi setelah laporannya terbit. */
  latestReportId: string | null;
  createdAt: string;
}

/** Angka ringkas satu tahun anggaran untuk halaman pengurus desa (GET /api/admin/overview). */
export interface AdminCycleStats {
  cycleId: string;
  proposalCount: number;
  tokenCount: number;
  ballotCount: number;
  reportCount: number;
  missingReason: number;
  pendingReview: number;
  injectedTotal: number;
}

export interface RegionsData {
  regions: RegionDto[];
  cycles: PublicCycleItem[];
}

export interface SandboxLaunch {
  cycleId: string;
  sandboxSessionId: string;
  caseSlug: string;
  demoVoterToken: string;
  session: SessionIdentity;
}
