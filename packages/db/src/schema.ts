import { sql } from "drizzle-orm";
import {
  bigint,
  bigserial,
  boolean,
  char,
  check,
  index,
  integer,
  jsonb,
  numeric,
  pgEnum,
  pgTable,
  primaryKey,
  real,
  smallint,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";
import {
  APP_ROLES,
  CATEGORIES,
  CLARIFICATION_STATUSES,
  CYCLE_STATUSES,
  DIFF_STATUSES,
  ITEM_KINDS,
  MATCH_METHODS,
  REASON_TAGS,
  REGION_TYPES,
  REVIEW_STATES,
  USER_ROLES,
} from "@sandira/shared";

// 8.1 Enum PostgreSQL
export const regionTypeEnum = pgEnum("region_type", REGION_TYPES);
export const userRoleEnum = pgEnum("user_role", USER_ROLES);
export const appRoleEnum = pgEnum("app_role", APP_ROLES);
export const cycleStatusEnum = pgEnum("cycle_status", CYCLE_STATUSES);
export const categoryEnum = pgEnum("category", CATEGORIES);
export const itemKindEnum = pgEnum("item_kind", ITEM_KINDS);
export const diffStatusEnum = pgEnum("diff_status", DIFF_STATUSES);
export const matchMethodEnum = pgEnum("match_method", MATCH_METHODS);
export const reviewStateEnum = pgEnum("review_state", REVIEW_STATES);
export const reasonTagEnum = pgEnum("reason_tag", REASON_TAGS);
export const clarificationStatusEnum = pgEnum("clarification_status", CLARIFICATION_STATUSES);

// 8.2 & 8.3 Tabel Inti & Pendukung

export const regions = pgTable(
  "regions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    name: varchar("name", { length: 120 }).notNull(),
    type: regionTypeEnum("type").notNull(),
    district: varchar("district", { length: 120 }),
    regency: varchar("regency", { length: 120 }),
    ceilingBudget: bigint("ceiling_budget", { mode: "number" }).notNull().default(0),
    isSandbox: boolean("is_sandbox").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [check("regions_ceiling_budget_non_negative", sql`${t.ceilingBudget} >= 0`)],
);

export const sandboxSessions = pgTable(
  "sandbox_sessions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    caseSlug: varchar("case_slug", { length: 60 }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  },
  (t) => [index("sandbox_sessions_expires_at_idx").on(t.expiresAt)],
);

export const users = pgTable(
  "users",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    regionId: uuid("region_id").references(() => regions.id, { onDelete: "set null" }),
    name: varchar("name", { length: 120 }).notNull(),
    email: varchar("email", { length: 180 }).notNull().unique(),
    passwordHash: text("password_hash").notNull(),
    role: userRoleEnum("role").notNull(),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("users_region_id_idx").on(t.regionId)],
);

export const budgetCycles = pgTable(
  "budget_cycles",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    regionId: uuid("region_id")
      .notNull()
      .references(() => regions.id, { onDelete: "cascade" }),
    year: integer("year").notNull(),
    status: cycleStatusEnum("status").notNull().default("DRAFT"),
    creditQuota: smallint("credit_quota").notNull().default(100),
    votingOpensAt: timestamp("voting_opens_at", { withTimezone: true }),
    votingClosesAt: timestamp("voting_closes_at", { withTimezone: true }),
    v1Hash: char("v1_hash", { length: 64 }),
    v1LockedAt: timestamp("v1_locked_at", { withTimezone: true }),
    v2Hash: char("v2_hash", { length: 64 }),
    v2Revision: integer("v2_revision").notNull().default(0),
    alignmentScore: numeric("alignment_score", { precision: 5, scale: 2 }),
    sandboxSessionId: uuid("sandbox_session_id").references(() => sandboxSessions.id, {
      onDelete: "cascade",
    }),
    createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("budget_cycles_region_year_real_uidx")
      .on(t.regionId, t.year)
      .where(sql`${t.sandboxSessionId} IS NULL`),
    index("budget_cycles_region_id_idx").on(t.regionId),
    index("budget_cycles_sandbox_session_id_idx").on(t.sandboxSessionId),
    check("budget_cycles_year_range", sql`${t.year} BETWEEN 2020 AND 2100`),
    check(
      "budget_cycles_voting_window_valid",
      sql`${t.votingOpensAt} IS NULL OR ${t.votingClosesAt} IS NULL OR ${t.votingClosesAt} > ${t.votingOpensAt}`,
    ),
  ],
);

export const proposalsV1 = pgTable(
  "proposals_v1",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    cycleId: uuid("cycle_id")
      .notNull()
      .references(() => budgetCycles.id, { onDelete: "cascade" }),
    code: varchar("code", { length: 20 }).notNull(),
    title: text("title").notNull(),
    description: text("description"),
    category: categoryEnum("category").notNull(),
    locationTag: varchar("location_tag", { length: 60 }).notNull(),
    estBudget: bigint("est_budget", { mode: "number" }).notNull(),
    proposer: varchar("proposer", { length: 120 }),
    qvTotalVotes: integer("qv_total_votes").notNull().default(0),
    qvVoterCount: integer("qv_voter_count").notNull().default(0),
    rankOrder: integer("rank_order"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("proposals_v1_cycle_code_uidx").on(t.cycleId, t.code),
    index("proposals_v1_cycle_rank_idx").on(t.cycleId, t.rankOrder),
    check("proposals_v1_est_budget_positive", sql`${t.estBudget} > 0`),
  ],
);

export const qvBallots = pgTable(
  "qv_ballots",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    cycleId: uuid("cycle_id")
      .notNull()
      .references(() => budgetCycles.id, { onDelete: "cascade" }),
    voterTokenHash: char("voter_token_hash", { length: 64 }).notNull(),
    proposalId: uuid("proposal_id")
      .notNull()
      .references(() => proposalsV1.id, { onDelete: "cascade" }),
    votesCast: smallint("votes_cast").notNull(),
    creditsSpent: smallint("credits_spent").notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("qv_ballots_cycle_voter_proposal_uidx").on(
      t.cycleId,
      t.voterTokenHash,
      t.proposalId,
    ),
    index("qv_ballots_proposal_id_idx").on(t.proposalId),
    check("qv_ballots_votes_range", sql`${t.votesCast} BETWEEN 1 AND 10`),
    check("qv_ballots_credits_quadratic", sql`${t.creditsSpent} = ${t.votesCast} * ${t.votesCast}`),
  ],
);

export const budgetItemsV2 = pgTable(
  "budget_items_v2",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    cycleId: uuid("cycle_id")
      .notNull()
      .references(() => budgetCycles.id, { onDelete: "cascade" }),
    revision: integer("revision").notNull(),
    sourceRow: integer("source_row").notNull(),
    refCode: varchar("ref_code", { length: 20 }),
    title: text("title").notNull(),
    category: categoryEnum("category").notNull(),
    locationTag: varchar("location_tag", { length: 60 }).notNull(),
    finalBudget: bigint("final_budget", { mode: "number" }).notNull(),
    kind: itemKindEnum("kind").notNull().default("USULAN"),
    fundingSource: varchar("funding_source", { length: 60 }),
    raw: jsonb("raw").$type<Record<string, unknown>>(),
  },
  (t) => [
    index("budget_items_v2_cycle_revision_idx").on(t.cycleId, t.revision),
    check("budget_items_v2_revision_positive", sql`${t.revision} >= 1`),
    check("budget_items_v2_budget_non_negative", sql`${t.finalBudget} >= 0`),
  ],
);

export const diffResults = pgTable(
  "diff_results",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    cycleId: uuid("cycle_id")
      .notNull()
      .references(() => budgetCycles.id, { onDelete: "cascade" }),
    v2Revision: integer("v2_revision").notNull(),
    v1Id: uuid("v1_id").references(() => proposalsV1.id, { onDelete: "cascade" }),
    v2Id: uuid("v2_id").references(() => budgetItemsV2.id, { onDelete: "cascade" }),
    diffStatus: diffStatusEnum("diff_status").notNull(),
    matchMethod: matchMethodEnum("match_method").notNull().default("NONE"),
    matchConfidence: real("match_confidence"),
    reviewState: reviewStateEnum("review_state").notNull().default("NOT_REQUIRED"),
    budgetV1: bigint("budget_v1", { mode: "number" }),
    budgetV2: bigint("budget_v2", { mode: "number" }),
    budgetDelta: bigint("budget_delta", { mode: "number" }),
    deltaPct: numeric("delta_pct", { precision: 8, scale: 2 }),
    reasonTag: reasonTagEnum("reason_tag"),
    reasonNote: text("reason_note"),
    reasonLink: text("reason_link"),
    reasonVersion: integer("reason_version").notNull().default(0),
    reasonBy: uuid("reason_by").references(() => users.id, { onDelete: "set null" }),
    reasonAt: timestamp("reason_at", { withTimezone: true }),
    auditHash: char("audit_hash", { length: 64 }),
  },
  (t) => [
    index("diff_results_cycle_rev_status_idx").on(t.cycleId, t.v2Revision, t.diffStatus),
    index("diff_results_v1_id_idx").on(t.v1Id),
    index("diff_results_v2_id_idx").on(t.v2Id),
    check("diff_results_at_least_one_side", sql`${t.v1Id} IS NOT NULL OR ${t.v2Id} IS NOT NULL`),
  ],
);

export const voterTokens = pgTable(
  "voter_tokens",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    cycleId: uuid("cycle_id")
      .notNull()
      .references(() => budgetCycles.id, { onDelete: "cascade" }),
    tokenHash: char("token_hash", { length: 64 }).notNull().unique(),
    label: varchar("label", { length: 40 }).notNull(),
    issuedAt: timestamp("issued_at", { withTimezone: true }).notNull().defaultNow(),
    firstUsedAt: timestamp("first_used_at", { withTimezone: true }),
    revoked: boolean("revoked").notNull().default(false),
  },
  (t) => [index("voter_tokens_cycle_id_idx").on(t.cycleId)],
);

export const ballotSubmissions = pgTable(
  "ballot_submissions",
  {
    cycleId: uuid("cycle_id")
      .notNull()
      .references(() => budgetCycles.id, { onDelete: "cascade" }),
    voterTokenHash: char("voter_token_hash", { length: 64 }).notNull(),
    receiptHash: char("receipt_hash", { length: 64 }).notNull(),
    totalCredits: smallint("total_credits").notNull(),
    submittedAt: timestamp("submitted_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.cycleId, t.voterTokenHash] }),
    index("ballot_submissions_receipt_idx").on(t.cycleId, t.receiptHash),
  ],
);

export const v2Imports = pgTable(
  "v2_imports",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    cycleId: uuid("cycle_id")
      .notNull()
      .references(() => budgetCycles.id, { onDelete: "cascade" }),
    revision: integer("revision").notNull(),
    fileName: varchar("file_name", { length: 255 }).notNull(),
    storagePath: text("storage_path").notNull(),
    fileSha256: char("file_sha256", { length: 64 }).notNull(),
    rowCount: integer("row_count").notNull(),
    columnMapping: jsonb("column_mapping").$type<Record<string, unknown>>().notNull(),
    uploadedBy: uuid("uploaded_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("v2_imports_cycle_revision_uidx").on(t.cycleId, t.revision)],
);

export const auditLog = pgTable(
  "audit_log",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    cycleId: uuid("cycle_id")
      .notNull()
      .references(() => budgetCycles.id, { onDelete: "cascade" }),
    seq: integer("seq").notNull(),
    action: varchar("action", { length: 40 }).notNull(),
    entityType: varchar("entity_type", { length: 40 }).notNull(),
    entityId: varchar("entity_id", { length: 80 }).notNull(),
    actorRole: appRoleEnum("actor_role").notNull(),
    actorRef: varchar("actor_ref", { length: 80 }),
    payload: jsonb("payload").$type<Record<string, unknown>>().notNull(),
    prevHash: char("prev_hash", { length: 64 }).notNull(),
    hash: char("hash", { length: 64 }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("audit_log_cycle_seq_uidx").on(t.cycleId, t.seq)],
);

export const clarifications = pgTable(
  "clarifications",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    diffId: uuid("diff_id")
      .notNull()
      .references(() => diffResults.id, { onDelete: "cascade" }),
    askerRole: appRoleEnum("asker_role").notNull(),
    askerRef: varchar("asker_ref", { length: 80 }),
    question: text("question").notNull(),
    answer: text("answer"),
    answeredBy: uuid("answered_by").references(() => users.id, { onDelete: "set null" }),
    status: clarificationStatusEnum("status").notNull().default("OPEN"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    answeredAt: timestamp("answered_at", { withTimezone: true }),
  },
  (t) => [index("clarifications_diff_id_idx").on(t.diffId)],
);

export const reports = pgTable(
  "reports",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    cycleId: uuid("cycle_id")
      .notNull()
      .references(() => budgetCycles.id, { onDelete: "cascade" }),
    v2Revision: integer("v2_revision").notNull(),
    reportNumber: varchar("report_number", { length: 40 }).notNull(),
    summary: jsonb("summary").$type<Record<string, unknown>>().notNull(),
    reportHash: char("report_hash", { length: 64 }).notNull(),
    chainHeadHash: char("chain_head_hash", { length: 64 }).notNull(),
    generatedBy: uuid("generated_by").references(() => users.id, { onDelete: "set null" }),
    generatedAt: timestamp("generated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("reports_cycle_id_idx").on(t.cycleId)],
);

export const loginAttempts = pgTable(
  "login_attempts",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    identifier: varchar("identifier", { length: 180 }).notNull(),
    attemptedAt: timestamp("attempted_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("login_attempts_identifier_time_idx").on(t.identifier, t.attemptedAt)],
);
