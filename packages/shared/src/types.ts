import type {
  AppRole,
  AuditAction,
  Category,
  ClarificationStatus,
  CycleStatus,
  DiffStatus,
  ItemKind,
  MatchMethod,
  ReasonTag,
  RegionType,
  ReviewState,
  UserRole,
} from "./enums";

export interface RegionDto {
  id: string;
  name: string;
  type: RegionType;
  district: string | null;
  regency: string | null;
  ceilingBudget: number;
  isSandbox: boolean;
  createdAt: string;
}

export interface BudgetCycleDto {
  id: string;
  regionId: string;
  region?: RegionDto;
  year: number;
  status: CycleStatus;
  creditQuota: number;
  votingOpensAt: string | null;
  votingClosesAt: string | null;
  v1Hash: string | null;
  v1LockedAt: string | null;
  v2Hash: string | null;
  v2Revision: number;
  alignmentScore: number | null;
  sandboxSessionId: string | null;
  createdAt: string;
}

export interface ProposalV1Input {
  id: string;
  code: string;
  title: string;
  description?: string | null;
  category: Category;
  locationTag: string;
  estBudget: number;
  proposer?: string | null;
  qvTotalVotes: number;
  qvVoterCount: number;
  rankOrder?: number | null;
}

export interface BallotAllocation {
  proposalId: string;
  votes: number;
}

export interface BudgetItemV2Input {
  id: string;
  sourceRow: number;
  refCode?: string | null;
  title: string;
  category: Category;
  locationTag: string;
  finalBudget: number;
  kind: ItemKind;
  fundingSource?: string | null;
  raw?: Record<string, unknown>;
}

export interface DiffComputationRow {
  v1Id: string | null;
  v2Id: string | null;
  diffStatus: DiffStatus;
  matchMethod: MatchMethod;
  matchConfidence: number | null;
  reviewState: ReviewState;
  budgetV1: number | null;
  budgetV2: number | null;
  budgetDelta: number | null;
  deltaPct: number | null;
}

export interface DiffCounts {
  MATCHED: number;
  MODIFIED: number;
  DROPPED: number;
  INJECTED: number;
  OUT_OF_SCOPE: number;
}

export interface DiffSummaryDto {
  alignmentScore: number;
  isProvisional: boolean;
  topRealized: number;
  topCount: number;
  injectedTotal: number;
  counts: DiffCounts;
  missingReason: number;
  pendingReview: number;
}

export interface DiffReasonDto {
  tag: ReasonTag;
  note: string;
  link: string | null;
  version: number;
  updatedAt: string | null;
  updatedByName?: string | null;
}

export interface DiffRowViewDto {
  id: string;
  status: DiffStatus;
  confidence: number | null;
  matchMethod: MatchMethod;
  reviewState: ReviewState;
  v1: {
    id: string;
    code: string;
    rank: number;
    title: string;
    category: Category;
    location: string;
    budget: number;
    votes: number;
    voterCount: number;
  } | null;
  v2: {
    id: string;
    sourceRow: number;
    refCode: string | null;
    title: string;
    category: Category;
    location: string;
    budget: number;
    kind: ItemKind;
    fundingSource: string | null;
  } | null;
  delta: number | null;
  deltaPct: number | null;
  reason: DiffReasonDto | null;
  auditHash: string | null;
  clarificationsOpen: number;
}

export interface AuditChainEntryInput {
  seq: number;
  cycleId: string;
  action: AuditAction;
  entityType: string;
  entityId: string;
  actorRole: AppRole;
  payload: Record<string, unknown>;
  createdAt: string;
  prevHash: string;
  hash: string;
}

export interface SessionIdentity {
  role: AppRole;
  userId?: string;
  userName?: string;
  userEmail?: string;
  staffRole?: UserRole;
  cycleId?: string;
  voterTokenHash?: string;
  sandboxSessionId?: string;
  caseSlug?: string;
}

export interface ColumnMapping {
  title: string;
  budget: string;
  refCode?: string | null;
  category?: string | null;
  location?: string | null;
  kind?: string | null;
  fundingSource?: string | null;
}

export interface ImportRowError {
  row: number;
  column: string;
  message: string;
}

export interface ImportRowWarning {
  row: number;
  message: string;
}

export interface ClarificationDto {
  id: string;
  diffId: string;
  askerRole: AppRole;
  question: string;
  answer: string | null;
  status: ClarificationStatus;
  createdAt: string;
  answeredAt: string | null;
}

/** Isi Berita Acara yang disimpan saat laporan dibuat (kolom `reports.summary`). */
export interface StoredReportPayload {
  reportNumber: string;
  regionName: string;
  regionType: string;
  district: string | null;
  regency: string | null;
  year: number;
  v1Hash: string;
  v1LockedAt: string | null;
  v2Hash: string;
  v2Revision: number;
  ballotCount: number;
  diffSummary: DiffSummaryDto;
  rows: DiffRowViewDto[];
  openClarifications: Array<{
    id: string;
    diffTitle: string;
    question: string;
    createdAt: string;
  }>;
}

export type ReportVerificationOutcome = "VALID_INTACT" | "VALID_OUTDATED" | "INVALID";
