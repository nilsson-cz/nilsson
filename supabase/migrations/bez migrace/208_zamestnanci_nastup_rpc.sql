-- =============================================================================
-- 208_zamestnanci_nastup_rpc.sql
-- Modul Zaměstnanci, F1 Nástup — RPC nad zamestnanec_nastup (TRD F1 §5).
-- Navazuje na 207.
--
--   nastup_napoj_se(id)        přihlášený: spáruje účet s pozvánkou podle shody e-mailu
--   nastup_uloz(id, data)      vlastník: uloží rozpracovaný dotazník
--   nastup_odeslat(id)         vlastník: odešle dotazník řediteli
--   nastup_vratit(id, duvod)   ředitel: vrátí odeslaný dotazník k opravě
--   nastup_zrusit(id, duvod)   ředitel: zruší nástup
--
-- Schválení (nastup_schvalit) a Můj profil (osobni_udaje_uloz) přijdou
-- s PR N3/N4 v samostatné migraci.
--
-- Chybové zprávy začínají kódem NASTUP_* — UI je překládá do češtiny
-- (lib/zamestnanci/nastup.ts).
--
-- Spustit RUČNĚ v Supabase SQL Editoru celé najednou, po 207. Idempotentní.
-- Pak `npm run db:types`.
-- =============================================================================

BEGIN;

-- -----------------------------------------------------------------------------
-- nastup_napoj_se
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION nastup_napoj_se(p_id uuid)
RETURNS zamestnanec_nastup
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $fn$
DECLARE
  v_uid   uuid := auth.uid();
  v_email text := lower(btrim(coalesce(auth.email(), '')));
  v_row   zamestnanec_nastup;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'NASTUP_NEPRIHLASEN' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_row FROM zamestnanec_nastup WHERE id = p_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'NASTUP_NENALEZEN' USING ERRCODE = 'P0002';
  END IF;

  IF v_row.email <> v_email THEN
    RAISE EXCEPTION 'NASTUP_JINY_EMAIL' USING ERRCODE = '42501';
  END IF;

  IF v_row.stav NOT IN ('pozvan', 'rozpracovan', 'vracen', 'odeslan') THEN
    RAISE EXCEPTION 'NASTUP_UZAVREN' USING ERRCODE = '22023';
  END IF;

  IF v_row.user_id IS NOT NULL THEN
    IF v_row.user_id <> v_uid THEN
      RAISE EXCEPTION 'NASTUP_JINY_UCET' USING ERRCODE = '42501';
    END IF;
    RETURN v_row;  -- už napárováno (idempotentní)
  END IF;

  IF v_row.pozvanka_plati_do < now() THEN
    RAISE EXCEPTION 'NASTUP_VYPRSELA' USING ERRCODE = '22023';
  END IF;

  UPDATE zamestnanec_nastup SET user_id = v_uid WHERE id = p_id
  RETURNING * INTO v_row;
  RETURN v_row;
END;
$fn$;

-- -----------------------------------------------------------------------------
-- nastup_uloz
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION nastup_uloz(p_id uuid, p_data jsonb)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $fn$
DECLARE
  v_stav text;
BEGIN
  SELECT stav INTO v_stav FROM zamestnanec_nastup
  WHERE id = p_id AND user_id = auth.uid()
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'NASTUP_NENALEZEN' USING ERRCODE = 'P0002';
  END IF;
  IF v_stav NOT IN ('pozvan', 'rozpracovan', 'vracen') THEN
    RAISE EXCEPTION 'NASTUP_NELZE_UPRAVIT' USING ERRCODE = '22023';
  END IF;
  IF p_data IS NULL OR jsonb_typeof(p_data) <> 'object' THEN
    RAISE EXCEPTION 'NASTUP_NEPLATNA_DATA' USING ERRCODE = '22023';
  END IF;
  IF octet_length(p_data::text) > 65536 THEN
    RAISE EXCEPTION 'NASTUP_DATA_PRILIS_VELKA' USING ERRCODE = '22023';
  END IF;

  UPDATE zamestnanec_nastup
  SET data = p_data,
      stav = CASE WHEN stav = 'pozvan' THEN 'rozpracovan' ELSE stav END
  WHERE id = p_id;
END;
$fn$;

-- -----------------------------------------------------------------------------
-- nastup_odeslat  (úplnost dotazníku ověřuje server action před voláním)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION nastup_odeslat(p_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $fn$
DECLARE
  v_stav text;
BEGIN
  SELECT stav INTO v_stav FROM zamestnanec_nastup
  WHERE id = p_id AND user_id = auth.uid()
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'NASTUP_NENALEZEN' USING ERRCODE = 'P0002';
  END IF;
  IF v_stav NOT IN ('rozpracovan', 'vracen') THEN
    RAISE EXCEPTION 'NASTUP_NELZE_ODESLAT' USING ERRCODE = '22023';
  END IF;

  UPDATE zamestnanec_nastup
  SET stav = 'odeslan', odeslano_at = now()
  WHERE id = p_id;
END;
$fn$;

-- -----------------------------------------------------------------------------
-- nastup_vratit
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION nastup_vratit(p_id uuid, p_duvod text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $fn$
BEGIN
  IF NOT is_director() THEN
    RAISE EXCEPTION 'NASTUP_JEN_REDITEL' USING ERRCODE = '42501';
  END IF;
  IF btrim(coalesce(p_duvod, '')) = '' THEN
    RAISE EXCEPTION 'NASTUP_CHYBI_DUVOD' USING ERRCODE = '22023';
  END IF;

  UPDATE zamestnanec_nastup
  SET stav = 'vracen', vraceno_at = now(), vraceno_duvod = btrim(p_duvod)
  WHERE id = p_id AND stav = 'odeslan';
  IF NOT FOUND THEN
    RAISE EXCEPTION 'NASTUP_NELZE_VRATIT' USING ERRCODE = '22023';
  END IF;
END;
$fn$;

-- -----------------------------------------------------------------------------
-- nastup_zrusit
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION nastup_zrusit(p_id uuid, p_duvod text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $fn$
BEGIN
  IF NOT is_director() THEN
    RAISE EXCEPTION 'NASTUP_JEN_REDITEL' USING ERRCODE = '42501';
  END IF;

  UPDATE zamestnanec_nastup
  SET stav = 'zrusen', zruseno_at = now(), zruseno_duvod = nullif(btrim(coalesce(p_duvod, '')), '')
  WHERE id = p_id AND stav NOT IN ('schvalen', 'zrusen');
  IF NOT FOUND THEN
    RAISE EXCEPTION 'NASTUP_NELZE_ZRUSIT' USING ERRCODE = '22023';
  END IF;
END;
$fn$;

-- -----------------------------------------------------------------------------
-- Práva: jen přihlášení
-- -----------------------------------------------------------------------------
REVOKE ALL ON FUNCTION nastup_napoj_se(uuid)      FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION nastup_uloz(uuid, jsonb)   FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION nastup_odeslat(uuid)       FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION nastup_vratit(uuid, text)  FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION nastup_zrusit(uuid, text)  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION nastup_napoj_se(uuid)     TO authenticated;
GRANT EXECUTE ON FUNCTION nastup_uloz(uuid, jsonb)  TO authenticated;
GRANT EXECUTE ON FUNCTION nastup_odeslat(uuid)      TO authenticated;
GRANT EXECUTE ON FUNCTION nastup_vratit(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION nastup_zrusit(uuid, text) TO authenticated;

COMMIT;

-- =============================================================================
-- Ověření (bez úvodních --):
--   SELECT p.proname, p.prosecdef,
--          has_function_privilege('anon', p.oid, 'EXECUTE') AS anon_exec
--   FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
--   WHERE n.nspname = 'public' AND p.proname LIKE 'nastup\_%'
--   ORDER BY 1;          -- 5 řádků, prosecdef = true, anon_exec = false
-- =============================================================================
