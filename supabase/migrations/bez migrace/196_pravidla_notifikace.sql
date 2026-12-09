-- =============================================================================
-- Migrace 196 — Pravidla a postupy F2/N1: periodické přeškolení + log upozornění
-- Datum: 2026-12-08
-- TRD: Nilsson_documentation/daily_notes/TRD-pravidla-a-postupy-F2-2026-12-08.md (§2)
--
-- Závislosti: 195 (pravidla_*), current_staff_id(), is_director(), auth.role()
--
-- Co dělá:
--   A. pravidla_notifikace_log — dedup + audit odeslaných DM/e-mailů (posílá až N2)
--   B. pravidla_cyklus(platnost, interval, dnes) — začátek aktuálního cyklu
--      přeškolení (NULL = první seznámení)
--   C. pravidla_stav — nový sloupec cyklus_od; potvrzení se páruje na aktuální
--      cyklus; lhůta cyklu 14 dní; service role (cron N2) smí číst všechny
--      Návratový typ se mění → DROP + CREATE + znovu práva.
--
-- Spouštět ručně v Supabase SQL editoru (celý soubor, je v transakci),
-- pak `npm run db:types`. Ověřovací SELECTy jsou na konci (mimo transakci).
-- =============================================================================

BEGIN;

-- -----------------------------------------------------------------------------
-- A. Log upozornění
-- -----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS pravidla_notifikace_log (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  typ         text NOT NULL CHECK (typ IN
                ('povinnost', 'uvitani', 'pred_lhutou', 'po_lhute', 'zruseno', 'souhrn_reditel', 'revize')),
  staff_id    uuid NOT NULL REFERENCES staff(id),
  dokument_id uuid REFERENCES pravidla_dokument(id) ON DELETE CASCADE,
  verze_id    uuid REFERENCES pravidla_verze(id) ON DELETE CASCADE,
  klic        text NOT NULL CHECK (btrim(klic) <> ''),
  kanal       text NOT NULL DEFAULT 'zadny' CHECK (kanal IN ('discord', 'email', 'zadny')),
  odeslano_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (typ, staff_id, klic)
);

CREATE INDEX IF NOT EXISTS pravidla_notifikace_log_verze_idx ON pravidla_notifikace_log (verze_id);
CREATE INDEX IF NOT EXISTS pravidla_notifikace_log_staff_idx ON pravidla_notifikace_log (staff_id, typ);

COMMENT ON TABLE pravidla_notifikace_log IS
  'Odeslaná upozornění modulu Pravidla a postupy (DM/e-mail). UNIQUE(typ, staff_id, klic) = dedup i zámek souběžných běhů. Zapisuje jen service role. Migrace 196.';

ALTER TABLE pravidla_notifikace_log ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON pravidla_notifikace_log FROM anon;

DROP POLICY IF EXISTS pravidla_notifikace_log_select ON pravidla_notifikace_log;
CREATE POLICY pravidla_notifikace_log_select ON pravidla_notifikace_log
  FOR SELECT TO authenticated USING (is_director());
-- Zápis: žádná policy → jen service role.

-- -----------------------------------------------------------------------------
-- B. Začátek aktuálního cyklu přeškolení (D18)
--    Výročí = platnost + n·interval měsíců (konec měsíce se zarovná jako v PG,
--    31. 8. + 6 měs. = 28./29. 2.). NULL = interval nenastaven nebo první
--    výročí ještě nenastalo. Zrcadlo v TS: lib/pravidla/cyklus.ts.
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION pravidla_cyklus(p_platnost date, p_interval int, p_dnes date)
RETURNS date
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT max((p_platnost + make_interval(months => n * p_interval))::date)
    FROM generate_series(1, 1200) AS n
   WHERE p_interval IS NOT NULL
     AND p_interval > 0
     AND p_platnost IS NOT NULL
     AND n * p_interval <= 1200                                   -- strop 100 let
     AND (p_platnost + make_interval(months => n * p_interval))::date <= p_dnes
$$;

COMMENT ON FUNCTION pravidla_cyklus(date, int, date) IS
  'Začátek aktuálního cyklu periodického přeškolení (poslední výročí platnosti ≤ dnes), NULL = první seznámení. Migrace 196.';

GRANT EXECUTE ON FUNCTION pravidla_cyklus(date, int, date) TO authenticated, service_role;

-- -----------------------------------------------------------------------------
-- C. pravidla_stav s cyklem
-- -----------------------------------------------------------------------------

DROP FUNCTION IF EXISTS pravidla_stav(uuid);

CREATE FUNCTION pravidla_stav(p_staff_id uuid DEFAULT NULL)
RETURNS TABLE (
  staff_id        uuid,
  dokument_id     uuid,
  verze_id        uuid,
  major           int,
  minor           int,
  stav            text,
  lhuta_do        date,
  potvrzeni_id    uuid,
  potvrzeno_at    timestamptz,
  potvrzeno_verze text,
  cyklus_od       date
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
#variable_conflict use_column
DECLARE
  v_self uuid := current_staff_id();
  v_dnes date := pravidla_dnes();
BEGIN
  -- Service role (cron upozornění, N2) čte všechny; jinak F1 pravidla.
  IF coalesce(auth.role(), '') <> 'service_role' THEN
    IF v_self IS NULL THEN
      RAISE EXCEPTION 'Jen pro zaměstnance.' USING ERRCODE = '42501';
    END IF;
    IF (p_staff_id IS NULL OR p_staff_id <> v_self) AND NOT is_director() THEN
      RAISE EXCEPTION 'Stav ostatních vidí jen ředitel.' USING ERRCODE = '42501';
    END IF;
  END IF;

  RETURN QUERY
  WITH zam AS (
    SELECT s.id, s.employment_start, staff_aktualni_role(s.id) AS role
      FROM staff s
     WHERE s.user_id IS NOT NULL
       AND (s.employment_end IS NULL OR s.employment_end >= v_dnes)
       AND (p_staff_id IS NULL OR s.id = p_staff_id)
  ),
  posl AS (            -- nejnovější verze živého dokumentu (vč. budoucí, D11)
    SELECT DISTINCT ON (v.dokument_id) v.*, d.interval_preskoleni_mesice AS d_interval
      FROM pravidla_verze v
      JOIN pravidla_dokument d ON d.id = v.dokument_id
     WHERE d.zruseno_k IS NULL OR d.zruseno_k > v_dnes
     ORDER BY v.dokument_id, v.major DESC, v.minor DESC
  ),
  par AS (
    SELECT z.id AS s_id, z.employment_start, z.role AS z_role,
           p.dokument_id AS d_id, p.id AS v_id, p.major AS v_major, p.minor AS v_minor,
           p.cilove_role, p.priorita,
           (h.nahrano_at AT TIME ZONE 'Europe/Prague')::date AS vydano,
           h.lhuta_dni AS h_lhuta,
           pravidla_cyklus(h.platnost_od, p.d_interval, v_dnes) AS cyklus
      FROM zam z
     CROSS JOIN posl p
      JOIN pravidla_verze h
        ON h.dokument_id = p.dokument_id AND h.major = p.major AND h.minor = 0
  ),
  vyp AS (
    SELECT par.*,
           (par.cilove_role IS NULL OR par.cilove_role && par.z_role) AS tyka,
           GREATEST(
             par.vydano,
             par.employment_start,
             CASE WHEN par.cilove_role IS NOT NULL THEN (
               SELECT min(sr.valid_from) FROM staff_roles sr
                WHERE sr.staff_id = par.s_id
                  AND sr.role = ANY (par.cilove_role)
                  AND sr.valid_from <= v_dnes
                  AND (sr.valid_to IS NULL OR sr.valid_to >= v_dnes)
             ) END,
             par.cyklus
           ) AS zaklad
      FROM par
  ),
  lh AS (
    SELECT vyp.*,
           vyp.zaklad + CASE
             WHEN vyp.zaklad = vyp.vydano THEN vyp.h_lhuta      -- nová verze: lhůta verze (≤ 15, § 305)
             WHEN vyp.zaklad = vyp.cyklus THEN 14                -- přeškolení (D18)
             WHEN vyp.priorita THEN 3                            -- nováček / změna role (D20)
             ELSE 14
           END AS lhuta
      FROM vyp
  )
  SELECT lh.s_id, lh.d_id, lh.v_id, lh.v_major, lh.v_minor,
         CASE
           WHEN NOT lh.tyka THEN 'netyka'
           WHEN pot.id IS NOT NULL THEN 'potvrzeno'
           WHEN v_dnes > lh.lhuta THEN 'po_lhute'
           ELSE 'ceka'
         END,
         CASE WHEN lh.tyka THEN lh.lhuta END,
         pot.id, pot.potvrzeno_at, pot.verze_txt,
         lh.cyklus
    FROM lh
    LEFT JOIN LATERAL (
      SELECT pp.id, pp.potvrzeno_at, (pv.major || '.' || pv.minor) AS verze_txt
        FROM pravidla_potvrzeni pp
        JOIN pravidla_verze pv ON pv.id = pp.verze_id
       WHERE pp.staff_id = lh.s_id
         AND pv.dokument_id = lh.d_id
         AND pv.major = lh.v_major                       -- drobná oprava přenáší potvrzení (D5)
         AND pp.cyklus_od IS NOT DISTINCT FROM lh.cyklus -- aktuální cyklus přeškolení (D18)
       ORDER BY pp.potvrzeno_at DESC
       LIMIT 1
    ) pot ON true;
END;
$$;

COMMENT ON FUNCTION pravidla_stav(uuid) IS
  'Stav seznámení zaměstnanec × dokument: netyka|potvrzeno|ceka|po_lhute + lhůta + aktuální cyklus přeškolení (TRD F1 §3, F2 §2.2). Ostatní vidí jen ředitel, všechny service role. Migrace 196.';

REVOKE EXECUTE ON FUNCTION pravidla_stav(uuid) FROM public, anon;
GRANT  EXECUTE ON FUNCTION pravidla_stav(uuid) TO authenticated, service_role;

COMMIT;

-- =============================================================================
-- Ověření (spouštět po migraci):
-- SELECT to_regclass('public.pravidla_notifikace_log');                     -- pravidla_notifikace_log
-- SELECT pravidla_cyklus('2026-09-01', 12, '2027-08-31');                    -- NULL (výročí ještě ne)
-- SELECT pravidla_cyklus('2026-09-01', 12, '2027-09-01');                    -- 2027-09-01
-- SELECT pravidla_cyklus('2026-09-01', 12, '2029-03-15');                    -- 2028-09-01
-- SELECT pravidla_cyklus('2026-08-31', 6,  '2027-02-28');                    -- 2027-02-28
-- SELECT pravidla_cyklus('2026-09-01', NULL, '2030-01-01');                  -- NULL
-- (pravidla_stav v SQL editoru neběží — role postgres není zaměstnanec; ověří se v aplikaci)
-- SELECT pg_get_function_result('pravidla_stav(uuid)'::regprocedure);        -- … cyklus_od date
-- =============================================================================
