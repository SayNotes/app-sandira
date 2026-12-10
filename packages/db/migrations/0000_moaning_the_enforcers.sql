CREATE TYPE "public"."app_role" AS ENUM('PUBLIK', 'WARGA', 'AUDITOR', 'PERANGKAT', 'ADMIN');--> statement-breakpoint
CREATE TYPE "public"."category" AS ENUM('INFRASTRUKTUR', 'KESEHATAN', 'PENDIDIKAN', 'EKONOMI', 'SOSIAL_BUDAYA', 'LINGKUNGAN_BENCANA', 'PEMERINTAHAN');--> statement-breakpoint
CREATE TYPE "public"."clarification_status" AS ENUM('OPEN', 'ANSWERED', 'CLOSED');--> statement-breakpoint
CREATE TYPE "public"."cycle_status" AS ENUM('DRAFT', 'VOTING', 'LOCKED', 'DIFFED', 'PUBLISHED');--> statement-breakpoint
CREATE TYPE "public"."diff_status" AS ENUM('MATCHED', 'MODIFIED', 'DROPPED', 'INJECTED', 'OUT_OF_SCOPE');--> statement-breakpoint
CREATE TYPE "public"."item_kind" AS ENUM('USULAN', 'RUTIN', 'WAJIB');--> statement-breakpoint
CREATE TYPE "public"."match_method" AS ENUM('CODE', 'AUTO', 'MANUAL', 'NONE');--> statement-breakpoint
CREATE TYPE "public"."reason_tag" AS ENUM('KETERBATASAN_PAGU', 'KEWENANGAN_KABUPATEN', 'TANGGAP_DARURAT', 'DUPLIKASI_PROGRAM', 'PRIORITAS_NASIONAL', 'LAINNYA');--> statement-breakpoint
CREATE TYPE "public"."region_type" AS ENUM('DESA', 'KELURAHAN');--> statement-breakpoint
CREATE TYPE "public"."review_state" AS ENUM('NOT_REQUIRED', 'PENDING', 'CONFIRMED', 'REJECTED');--> statement-breakpoint
CREATE TYPE "public"."user_role" AS ENUM('AUDITOR', 'PERANGKAT', 'ADMIN');--> statement-breakpoint
CREATE TABLE "audit_log" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"cycle_id" uuid NOT NULL,
	"seq" integer NOT NULL,
	"action" varchar(40) NOT NULL,
	"entity_type" varchar(40) NOT NULL,
	"entity_id" varchar(80) NOT NULL,
	"actor_role" "app_role" NOT NULL,
	"actor_ref" varchar(80),
	"payload" jsonb NOT NULL,
	"prev_hash" char(64) NOT NULL,
	"hash" char(64) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "ballot_submissions" (
	"cycle_id" uuid NOT NULL,
	"voter_token_hash" char(64) NOT NULL,
	"receipt_hash" char(64) NOT NULL,
	"total_credits" smallint NOT NULL,
	"submitted_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "ballot_submissions_cycle_id_voter_token_hash_pk" PRIMARY KEY("cycle_id","voter_token_hash")
);
--> statement-breakpoint
CREATE TABLE "budget_cycles" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"region_id" uuid NOT NULL,
	"year" integer NOT NULL,
	"status" "cycle_status" DEFAULT 'DRAFT' NOT NULL,
	"credit_quota" smallint DEFAULT 100 NOT NULL,
	"voting_opens_at" timestamp with time zone,
	"voting_closes_at" timestamp with time zone,
	"v1_hash" char(64),
	"v1_locked_at" timestamp with time zone,
	"v2_hash" char(64),
	"v2_revision" integer DEFAULT 0 NOT NULL,
	"alignment_score" numeric(5, 2),
	"sandbox_session_id" uuid,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "budget_cycles_year_range" CHECK ("budget_cycles"."year" BETWEEN 2020 AND 2100),
	CONSTRAINT "budget_cycles_voting_window_valid" CHECK ("budget_cycles"."voting_opens_at" IS NULL OR "budget_cycles"."voting_closes_at" IS NULL OR "budget_cycles"."voting_closes_at" > "budget_cycles"."voting_opens_at")
);
--> statement-breakpoint
CREATE TABLE "budget_items_v2" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"cycle_id" uuid NOT NULL,
	"revision" integer NOT NULL,
	"source_row" integer NOT NULL,
	"ref_code" varchar(20),
	"title" text NOT NULL,
	"category" "category" NOT NULL,
	"location_tag" varchar(60) NOT NULL,
	"final_budget" bigint NOT NULL,
	"kind" "item_kind" DEFAULT 'USULAN' NOT NULL,
	"funding_source" varchar(60),
	"raw" jsonb,
	CONSTRAINT "budget_items_v2_revision_positive" CHECK ("budget_items_v2"."revision" >= 1),
	CONSTRAINT "budget_items_v2_budget_non_negative" CHECK ("budget_items_v2"."final_budget" >= 0)
);
--> statement-breakpoint
CREATE TABLE "clarifications" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"diff_id" uuid NOT NULL,
	"asker_role" "app_role" NOT NULL,
	"asker_ref" varchar(80),
	"question" text NOT NULL,
	"answer" text,
	"answered_by" uuid,
	"status" "clarification_status" DEFAULT 'OPEN' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"answered_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "diff_results" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"cycle_id" uuid NOT NULL,
	"v2_revision" integer NOT NULL,
	"v1_id" uuid,
	"v2_id" uuid,
	"diff_status" "diff_status" NOT NULL,
	"match_method" "match_method" DEFAULT 'NONE' NOT NULL,
	"match_confidence" real,
	"review_state" "review_state" DEFAULT 'NOT_REQUIRED' NOT NULL,
	"budget_v1" bigint,
	"budget_v2" bigint,
	"budget_delta" bigint,
	"delta_pct" numeric(8, 2),
	"reason_tag" "reason_tag",
	"reason_note" text,
	"reason_link" text,
	"reason_version" integer DEFAULT 0 NOT NULL,
	"reason_by" uuid,
	"reason_at" timestamp with time zone,
	"audit_hash" char(64),
	CONSTRAINT "diff_results_at_least_one_side" CHECK ("diff_results"."v1_id" IS NOT NULL OR "diff_results"."v2_id" IS NOT NULL)
);
--> statement-breakpoint
CREATE TABLE "login_attempts" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"identifier" varchar(180) NOT NULL,
	"attempted_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "proposals_v1" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"cycle_id" uuid NOT NULL,
	"code" varchar(20) NOT NULL,
	"title" text NOT NULL,
	"description" text,
	"category" "category" NOT NULL,
	"location_tag" varchar(60) NOT NULL,
	"est_budget" bigint NOT NULL,
	"proposer" varchar(120),
	"qv_total_votes" integer DEFAULT 0 NOT NULL,
	"qv_voter_count" integer DEFAULT 0 NOT NULL,
	"rank_order" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "proposals_v1_est_budget_positive" CHECK ("proposals_v1"."est_budget" > 0)
);
--> statement-breakpoint
CREATE TABLE "qv_ballots" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"cycle_id" uuid NOT NULL,
	"voter_token_hash" char(64) NOT NULL,
	"proposal_id" uuid NOT NULL,
	"votes_cast" smallint NOT NULL,
	"credits_spent" smallint NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "qv_ballots_votes_range" CHECK ("qv_ballots"."votes_cast" BETWEEN 1 AND 10),
	CONSTRAINT "qv_ballots_credits_quadratic" CHECK ("qv_ballots"."credits_spent" = "qv_ballots"."votes_cast" * "qv_ballots"."votes_cast")
);
--> statement-breakpoint
CREATE TABLE "regions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" varchar(120) NOT NULL,
	"type" "region_type" NOT NULL,
	"district" varchar(120),
	"regency" varchar(120),
	"ceiling_budget" bigint DEFAULT 0 NOT NULL,
	"is_sandbox" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "regions_ceiling_budget_non_negative" CHECK ("regions"."ceiling_budget" >= 0)
);
--> statement-breakpoint
CREATE TABLE "reports" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"cycle_id" uuid NOT NULL,
	"v2_revision" integer NOT NULL,
	"report_number" varchar(40) NOT NULL,
	"summary" jsonb NOT NULL,
	"report_hash" char(64) NOT NULL,
	"chain_head_hash" char(64) NOT NULL,
	"generated_by" uuid,
	"generated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sandbox_sessions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"case_slug" varchar(60) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"region_id" uuid,
	"name" varchar(120) NOT NULL,
	"email" varchar(180) NOT NULL,
	"password_hash" text NOT NULL,
	"role" "user_role" NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "users_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "v2_imports" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"cycle_id" uuid NOT NULL,
	"revision" integer NOT NULL,
	"file_name" varchar(255) NOT NULL,
	"storage_path" text NOT NULL,
	"file_sha256" char(64) NOT NULL,
	"row_count" integer NOT NULL,
	"column_mapping" jsonb NOT NULL,
	"uploaded_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "voter_tokens" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"cycle_id" uuid NOT NULL,
	"token_hash" char(64) NOT NULL,
	"label" varchar(40) NOT NULL,
	"issued_at" timestamp with time zone DEFAULT now() NOT NULL,
	"first_used_at" timestamp with time zone,
	"revoked" boolean DEFAULT false NOT NULL,
	CONSTRAINT "voter_tokens_token_hash_unique" UNIQUE("token_hash")
);
--> statement-breakpoint
ALTER TABLE "audit_log" ADD CONSTRAINT "audit_log_cycle_id_budget_cycles_id_fk" FOREIGN KEY ("cycle_id") REFERENCES "public"."budget_cycles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ballot_submissions" ADD CONSTRAINT "ballot_submissions_cycle_id_budget_cycles_id_fk" FOREIGN KEY ("cycle_id") REFERENCES "public"."budget_cycles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "budget_cycles" ADD CONSTRAINT "budget_cycles_region_id_regions_id_fk" FOREIGN KEY ("region_id") REFERENCES "public"."regions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "budget_cycles" ADD CONSTRAINT "budget_cycles_sandbox_session_id_sandbox_sessions_id_fk" FOREIGN KEY ("sandbox_session_id") REFERENCES "public"."sandbox_sessions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "budget_cycles" ADD CONSTRAINT "budget_cycles_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "budget_items_v2" ADD CONSTRAINT "budget_items_v2_cycle_id_budget_cycles_id_fk" FOREIGN KEY ("cycle_id") REFERENCES "public"."budget_cycles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "clarifications" ADD CONSTRAINT "clarifications_diff_id_diff_results_id_fk" FOREIGN KEY ("diff_id") REFERENCES "public"."diff_results"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "clarifications" ADD CONSTRAINT "clarifications_answered_by_users_id_fk" FOREIGN KEY ("answered_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "diff_results" ADD CONSTRAINT "diff_results_cycle_id_budget_cycles_id_fk" FOREIGN KEY ("cycle_id") REFERENCES "public"."budget_cycles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "diff_results" ADD CONSTRAINT "diff_results_v1_id_proposals_v1_id_fk" FOREIGN KEY ("v1_id") REFERENCES "public"."proposals_v1"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "diff_results" ADD CONSTRAINT "diff_results_v2_id_budget_items_v2_id_fk" FOREIGN KEY ("v2_id") REFERENCES "public"."budget_items_v2"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "diff_results" ADD CONSTRAINT "diff_results_reason_by_users_id_fk" FOREIGN KEY ("reason_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "proposals_v1" ADD CONSTRAINT "proposals_v1_cycle_id_budget_cycles_id_fk" FOREIGN KEY ("cycle_id") REFERENCES "public"."budget_cycles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "qv_ballots" ADD CONSTRAINT "qv_ballots_cycle_id_budget_cycles_id_fk" FOREIGN KEY ("cycle_id") REFERENCES "public"."budget_cycles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "qv_ballots" ADD CONSTRAINT "qv_ballots_proposal_id_proposals_v1_id_fk" FOREIGN KEY ("proposal_id") REFERENCES "public"."proposals_v1"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reports" ADD CONSTRAINT "reports_cycle_id_budget_cycles_id_fk" FOREIGN KEY ("cycle_id") REFERENCES "public"."budget_cycles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reports" ADD CONSTRAINT "reports_generated_by_users_id_fk" FOREIGN KEY ("generated_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_region_id_regions_id_fk" FOREIGN KEY ("region_id") REFERENCES "public"."regions"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "v2_imports" ADD CONSTRAINT "v2_imports_cycle_id_budget_cycles_id_fk" FOREIGN KEY ("cycle_id") REFERENCES "public"."budget_cycles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "v2_imports" ADD CONSTRAINT "v2_imports_uploaded_by_users_id_fk" FOREIGN KEY ("uploaded_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "voter_tokens" ADD CONSTRAINT "voter_tokens_cycle_id_budget_cycles_id_fk" FOREIGN KEY ("cycle_id") REFERENCES "public"."budget_cycles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "audit_log_cycle_seq_uidx" ON "audit_log" USING btree ("cycle_id","seq");--> statement-breakpoint
CREATE INDEX "ballot_submissions_receipt_idx" ON "ballot_submissions" USING btree ("cycle_id","receipt_hash");--> statement-breakpoint
CREATE UNIQUE INDEX "budget_cycles_region_year_real_uidx" ON "budget_cycles" USING btree ("region_id","year") WHERE "budget_cycles"."sandbox_session_id" IS NULL;--> statement-breakpoint
CREATE INDEX "budget_cycles_region_id_idx" ON "budget_cycles" USING btree ("region_id");--> statement-breakpoint
CREATE INDEX "budget_cycles_sandbox_session_id_idx" ON "budget_cycles" USING btree ("sandbox_session_id");--> statement-breakpoint
CREATE INDEX "budget_items_v2_cycle_revision_idx" ON "budget_items_v2" USING btree ("cycle_id","revision");--> statement-breakpoint
CREATE INDEX "clarifications_diff_id_idx" ON "clarifications" USING btree ("diff_id");--> statement-breakpoint
CREATE INDEX "diff_results_cycle_rev_status_idx" ON "diff_results" USING btree ("cycle_id","v2_revision","diff_status");--> statement-breakpoint
CREATE INDEX "diff_results_v1_id_idx" ON "diff_results" USING btree ("v1_id");--> statement-breakpoint
CREATE INDEX "diff_results_v2_id_idx" ON "diff_results" USING btree ("v2_id");--> statement-breakpoint
CREATE INDEX "login_attempts_identifier_time_idx" ON "login_attempts" USING btree ("identifier","attempted_at");--> statement-breakpoint
CREATE UNIQUE INDEX "proposals_v1_cycle_code_uidx" ON "proposals_v1" USING btree ("cycle_id","code");--> statement-breakpoint
CREATE INDEX "proposals_v1_cycle_rank_idx" ON "proposals_v1" USING btree ("cycle_id","rank_order");--> statement-breakpoint
CREATE UNIQUE INDEX "qv_ballots_cycle_voter_proposal_uidx" ON "qv_ballots" USING btree ("cycle_id","voter_token_hash","proposal_id");--> statement-breakpoint
CREATE INDEX "qv_ballots_proposal_id_idx" ON "qv_ballots" USING btree ("proposal_id");--> statement-breakpoint
CREATE INDEX "reports_cycle_id_idx" ON "reports" USING btree ("cycle_id");--> statement-breakpoint
CREATE INDEX "sandbox_sessions_expires_at_idx" ON "sandbox_sessions" USING btree ("expires_at");--> statement-breakpoint
CREATE INDEX "users_region_id_idx" ON "users" USING btree ("region_id");--> statement-breakpoint
CREATE UNIQUE INDEX "v2_imports_cycle_revision_uidx" ON "v2_imports" USING btree ("cycle_id","revision");--> statement-breakpoint
CREATE INDEX "voter_tokens_cycle_id_idx" ON "voter_tokens" USING btree ("cycle_id");