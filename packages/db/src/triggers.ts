/**
 * SQL Trigger Integritas & Kebijakan RLS Deny-All sesuai Bagian 8.4:
 * 1. audit_log append-only (menolak UPDATE dan menolak DELETE kecuali pembersihan sandbox > 24 jam)
 * 2. budget_cycles menolak perubahan v1_hash setelah terisi serta menolak transisi status mundur
 * 3. proposals_v1 menolak perubahan konten setelah lewat DRAFT dan membeku total setelah LOCKED
 * 4. qv_ballots hanya mengizinkan INSERT/UPDATE/DELETE saat status siklus VOTING
 * 5. RLS diaktifkan di seluruh tabel publik dengan deny-all untuk anon & authenticated (Supabase)
 */
export const INTEGRITY_TRIGGERS_AND_RLS_SQL = `
-- 1. Trigger append-only pada audit_log
CREATE OR REPLACE FUNCTION sandira_protect_audit_log()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  v_sandbox_id UUID;
BEGIN
  IF TG_OP = 'UPDATE' THEN
    RAISE EXCEPTION 'audit_log bersifat append-only dan tidak dapat diubah.';
  END IF;

  IF TG_OP = 'DELETE' THEN
    IF current_setting('sandira.purging_sandbox', true) = 'on' THEN
      SELECT sandbox_session_id INTO v_sandbox_id
      FROM budget_cycles
      WHERE id = OLD.cycle_id;

      IF v_sandbox_id IS NOT NULL THEN
        RETURN OLD;
      END IF;
    END IF;
    RAISE EXCEPTION 'audit_log bersifat append-only dan tidak dapat dihapus.';
  END IF;

  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_audit_log ON audit_log;
CREATE TRIGGER trg_protect_audit_log
BEFORE UPDATE OR DELETE ON audit_log
FOR EACH ROW EXECUTE FUNCTION sandira_protect_audit_log();

-- 2. Trigger immutability v1_hash & arah status satu arah pada budget_cycles
CREATE OR REPLACE FUNCTION sandira_protect_budget_cycle()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  old_rank INT;
  new_rank INT;
BEGIN
  IF OLD.v1_hash IS NOT NULL AND (NEW.v1_hash IS DISTINCT FROM OLD.v1_hash) THEN
    RAISE EXCEPTION 'Commit V1 hash (v1_hash) sudah dikunci permanen dan tidak dapat diubah.';
  END IF;

  old_rank := CASE OLD.status
    WHEN 'DRAFT' THEN 1
    WHEN 'VOTING' THEN 2
    WHEN 'LOCKED' THEN 3
    WHEN 'DIFFED' THEN 4
    WHEN 'PUBLISHED' THEN 5
  END;

  new_rank := CASE NEW.status
    WHEN 'DRAFT' THEN 1
    WHEN 'VOTING' THEN 2
    WHEN 'LOCKED' THEN 3
    WHEN 'DIFFED' THEN 4
    WHEN 'PUBLISHED' THEN 5
  END;

  IF new_rank < old_rank THEN
    RAISE EXCEPTION 'Transisi status siklus tidak boleh bergerak mundur (% -> %).', OLD.status, NEW.status;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_budget_cycle ON budget_cycles;
CREATE TRIGGER trg_protect_budget_cycle
BEFORE UPDATE ON budget_cycles
FOR EACH ROW EXECUTE FUNCTION sandira_protect_budget_cycle();

-- 3. Trigger pembekuan proposals_v1 berdasarkan status siklus
CREATE OR REPLACE FUNCTION sandira_protect_proposals_v1()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  v_status cycle_status;
  v_sandbox_id UUID;
BEGIN
  IF TG_OP = 'DELETE' THEN
    SELECT status, sandbox_session_id INTO v_status, v_sandbox_id
    FROM budget_cycles
    WHERE id = OLD.cycle_id;

    -- Izinkan cascade delete saat sesi sandbox kedaluwarsa sedang dibersihkan
    IF current_setting('sandira.purging_sandbox', true) = 'on' AND v_sandbox_id IS NOT NULL THEN
      RETURN OLD;
    END IF;

    IF v_status IS NOT NULL AND v_status <> 'DRAFT' THEN
      RAISE EXCEPTION 'Usulan V1 tidak dapat dihapus setelah status siklus melewati DRAFT (%).', v_status;
    END IF;
    RETURN OLD;
  END IF;

  SELECT status INTO v_status FROM budget_cycles WHERE id = NEW.cycle_id;

  IF TG_OP = 'INSERT' THEN
    IF v_status <> 'DRAFT' THEN
      RAISE EXCEPTION 'Usulan V1 baru hanya dapat ditambahkan saat siklus berstatus DRAFT (saat ini: %).', v_status;
    END IF;
    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE' THEN
    IF v_status = 'DRAFT' THEN
      RETURN NEW;
    ELSIF v_status = 'VOTING' THEN
      -- Saat VOTING hanya agregat suara dan rank_order (ketika proses penguncian V1) yang boleh diperbarui
      IF NEW.code IS DISTINCT FROM OLD.code
         OR NEW.title IS DISTINCT FROM OLD.title
         OR NEW.description IS DISTINCT FROM OLD.description
         OR NEW.category IS DISTINCT FROM OLD.category
         OR NEW.location_tag IS DISTINCT FROM OLD.location_tag
         OR NEW.est_budget IS DISTINCT FROM OLD.est_budget
         OR NEW.proposer IS DISTINCT FROM OLD.proposer THEN
        RAISE EXCEPTION 'Rincian usulan V1 tidak dapat diubah setelah pemungutan suara dibuka.';
      END IF;
      RETURN NEW;
    ELSE
      RAISE EXCEPTION 'Usulan Commit V1 telah dibekukan permanen pada status %.', v_status;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_proposals_v1 ON proposals_v1;
CREATE TRIGGER trg_protect_proposals_v1
BEFORE INSERT OR UPDATE OR DELETE ON proposals_v1
FOR EACH ROW EXECUTE FUNCTION sandira_protect_proposals_v1();

-- 4. Trigger pembekuan qv_ballots di luar status VOTING
CREATE OR REPLACE FUNCTION sandira_protect_qv_ballots()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  v_cycle_id UUID;
  v_status cycle_status;
  v_sandbox_id UUID;
BEGIN
  v_cycle_id := CASE WHEN TG_OP = 'DELETE' THEN OLD.cycle_id ELSE NEW.cycle_id END;

  SELECT status, sandbox_session_id INTO v_status, v_sandbox_id
  FROM budget_cycles
  WHERE id = v_cycle_id;

  IF TG_OP = 'DELETE' AND current_setting('sandira.purging_sandbox', true) = 'on' AND v_sandbox_id IS NOT NULL THEN
    RETURN OLD;
  END IF;

  IF v_status IS NOT NULL AND v_status <> 'VOTING' THEN
    RAISE EXCEPTION 'Surat suara QV hanya dapat diubah saat siklus berstatus VOTING (saat ini: %).', v_status;
  END IF;

  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_qv_ballots ON qv_ballots;
CREATE TRIGGER trg_protect_qv_ballots
BEFORE INSERT OR UPDATE OR DELETE ON qv_ballots
FOR EACH ROW EXECUTE FUNCTION sandira_protect_qv_ballots();

-- 5. Row Level Security (RLS) deny-all untuk anon & authenticated (Bagian 8.4 & 15.2)
ALTER TABLE regions ENABLE ROW LEVEL SECURITY;
ALTER TABLE sandbox_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE budget_cycles ENABLE ROW LEVEL SECURITY;
ALTER TABLE proposals_v1 ENABLE ROW LEVEL SECURITY;
ALTER TABLE qv_ballots ENABLE ROW LEVEL SECURITY;
ALTER TABLE budget_items_v2 ENABLE ROW LEVEL SECURITY;
ALTER TABLE diff_results ENABLE ROW LEVEL SECURITY;
ALTER TABLE voter_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE ballot_submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE v2_imports ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE clarifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE login_attempts ENABLE ROW LEVEL SECURITY;
`;
