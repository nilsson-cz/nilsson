-- =============================================================================
-- Migrace 203 — Push odběry podle uživatele (PWA zaměstnanci F3)
-- Datum: 2026-12-17
-- Prerekvizita: 173_push_subscriptions.sql
-- PRD: Nilsson_documentation/daily_notes/PRD-pwa-zamestnanci-2026-11-12.md (R5, F3)
--
-- Odběr web push se váže na přihlášený účet (user_id), ne na roli. Jeden telefon
-- = jeden odběr i u lidí, kteří jsou zaměstnanec i rodič.
--
--   A. user_id (doplněno u stávajících odběrů z guardians.user_id), NOT NULL
--   B. guardian_id nullable — vyplněno, je-li uživatel zároveň ZZ. Rozesílání
--      rodičům (Mikrozprávy, Odchody) dál hledá odběry podle guardian_id → beze změny.
--   C. RLS: vlastní odběry = user_id = auth.uid() (nebo guardian_id jako dřív)
--   D. push_subscribe / push_unsubscribe: smí ZZ i zaměstnanec
--
-- Celé v transakci: když backfill nechá user_id NULL, SET NOT NULL selže
-- a nic se nezmění (viz předkontrola níže).
--
-- Předkontrola (má vrátit 0):
--   SELECT count(*) FROM push_subscriptions ps
--     LEFT JOIN guardians g ON g.id = ps.guardian_id
--    WHERE g.user_id IS NULL;
-- =============================================================================

BEGIN;

-- A) user_id
ALTER TABLE push_subscriptions
  ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE;

UPDATE push_subscriptions ps
   SET user_id = g.user_id
  FROM guardians g
 WHERE g.id = ps.guardian_id
   AND ps.user_id IS NULL;

ALTER TABLE push_subscriptions ALTER COLUMN user_id SET NOT NULL;

CREATE INDEX IF NOT EXISTS idx_ps_user_active
  ON push_subscriptions (user_id) WHERE revoked_at IS NULL;

-- B) guardian_id nepovinné (zaměstnanec, který není rodič)
ALTER TABLE push_subscriptions ALTER COLUMN guardian_id DROP NOT NULL;

COMMENT ON TABLE push_subscriptions IS
  'Web push odběry podle účtu (user_id); guardian_id vyplněno, je-li účet i ZZ. '
  'Zápis jen přes RPC push_subscribe/push_unsubscribe, server (service role) '
  'nastavuje last_success_at a revoked_at (404/410 = gone).';

-- C) RLS — vlastní odběry
DROP POLICY IF EXISTS ps_select_own ON push_subscriptions;
CREATE POLICY ps_select_own ON push_subscriptions
    FOR SELECT USING (user_id = auth.uid() OR guardian_id = current_guardian_id());

-- D) RPC
CREATE OR REPLACE FUNCTION push_subscribe(
    p_endpoint   TEXT,
    p_p256dh     TEXT,
    p_auth       TEXT,
    p_user_agent TEXT,
    p_platform   TEXT
)
RETURNS UUID
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = public
AS $fn$
DECLARE
  v_user     UUID := auth.uid();
  v_guardian UUID := current_guardian_id();
  v_id       UUID;
BEGIN
  IF v_user IS NULL OR (v_guardian IS NULL AND current_staff_id() IS NULL) THEN
    RAISE EXCEPTION 'push_subscribe: pouze přihlášený zákonný zástupce nebo zaměstnanec';
  END IF;

  INSERT INTO push_subscriptions (user_id, guardian_id, endpoint, p256dh, auth, user_agent, platform)
  VALUES (v_user, v_guardian, p_endpoint, p_p256dh, p_auth, left(p_user_agent, 300), p_platform)
  ON CONFLICT (endpoint) DO UPDATE
     SET user_id       = EXCLUDED.user_id,
         guardian_id   = EXCLUDED.guardian_id,
         p256dh        = EXCLUDED.p256dh,
         auth          = EXCLUDED.auth,
         user_agent    = EXCLUDED.user_agent,
         platform      = EXCLUDED.platform,
         updated_at    = now(),
         revoked_at    = NULL,
         revoke_reason = NULL
  RETURNING id INTO v_id;

  RETURN v_id;
END;
$fn$;

CREATE OR REPLACE FUNCTION push_unsubscribe(p_endpoint TEXT)
RETURNS VOID
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = public
AS $fn$
DECLARE
  v_user UUID := auth.uid();
BEGIN
  IF v_user IS NULL THEN
    RAISE EXCEPTION 'push_unsubscribe: nepřihlášený uživatel';
  END IF;

  UPDATE push_subscriptions
     SET revoked_at = now(), revoke_reason = 'user', updated_at = now()
   WHERE endpoint = p_endpoint
     AND (user_id = v_user OR guardian_id = current_guardian_id())
     AND revoked_at IS NULL;
END;
$fn$;

REVOKE ALL     ON FUNCTION push_subscribe(text, text, text, text, text) FROM PUBLIC, anon;
GRANT  EXECUTE ON FUNCTION push_subscribe(text, text, text, text, text) TO authenticated;
REVOKE ALL     ON FUNCTION push_unsubscribe(text) FROM PUBLIC, anon;
GRANT  EXECUTE ON FUNCTION push_unsubscribe(text) TO authenticated;

COMMIT;

-- Ověření (spustit po migraci):
--   SELECT count(*) FILTER (WHERE user_id IS NULL) AS bez_user,
--          count(*) AS celkem
--     FROM push_subscriptions;                                  -- bez_user = 0
--   SELECT is_nullable FROM information_schema.columns
--    WHERE table_name = 'push_subscriptions' AND column_name = 'guardian_id';  -- YES
--   SELECT pg_get_functiondef('push_subscribe(text,text,text,text,text)'::regprocedure)
--     LIKE '%current_staff_id%';                                -- true
