-- =============================================================================
-- 212 — Zápis: přepočet věkové klasifikace + druhý zákonný zástupce
-- Spustit ručně v Supabase SQL Editoru PŘED nasazením kódu (nové sloupce).
--
-- 1) enrollment_applications.druhy_zastupce_duvod — prohlášení žadatele, proč
--    druhého zástupce nelze pozvat. Odeslání žádosti vyžaduje odeslanou
--    pozvánku, NEBO toto prohlášení.
-- 2) enrollment_mark_invite_sent — od migrace 087 směl volat jen zaměstnanec,
--    pozvánku ale posílá rodič → pozvanka_odeslana_at zůstávalo NULL.
--    Nově i vlastník dané žádosti.
-- 3) Přepočet věku: rok zápisu se bral z okno_od (10. 9. 2026 → 2026), správně
--    je rok nástupu (2027). Opravuje dosud nerozhodnuté žádosti o zápis.
-- =============================================================================

BEGIN;

ALTER TABLE enrollment_applications
  ADD COLUMN IF NOT EXISTS druhy_zastupce_duvod text,
  ADD COLUMN IF NOT EXISTS druhy_zastupce_prohlaseno_at timestamptz;

ALTER TABLE enrollment_applications
  DROP CONSTRAINT IF EXISTS chk_druhy_zastupce_duvod;
ALTER TABLE enrollment_applications
  ADD CONSTRAINT chk_druhy_zastupce_duvod CHECK (
    druhy_zastupce_duvod IS NULL OR druhy_zastupce_duvod IN
      ('nezije', 'neznamy', 'soud', 'nezpusobily', 'porucnik', 'nelze_kontaktovat')
  );

COMMENT ON COLUMN enrollment_applications.druhy_zastupce_duvod IS
  'Prohlášení žadatele, proč nepozval druhého zákonného zástupce (§ 868–871, 878, 928 OZ; '
  'nelze_kontaktovat = není zákonný důvod, řeší škola). NULL = neprohlášeno.';

CREATE OR REPLACE FUNCTION enrollment_mark_invite_sent(p_guardian_id uuid)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $fn$
BEGIN
  IF current_staff_id() IS NULL AND NOT EXISTS (
    SELECT 1
    FROM enrollment_guardians g
    JOIN enrollment_guardians v ON v.application_id = g.application_id
    WHERE g.id = p_guardian_id
      AND v.role_v_zadosti = 'vlastnik'
      AND v.auth_user_id = auth.uid()
  ) THEN
    RAISE EXCEPTION 'enrollment_mark_invite_sent: pouze zaměstnanec nebo vlastník žádosti'
      USING ERRCODE = '42501';
  END IF;
  UPDATE enrollment_guardians
     SET pozvanka_odeslana_at = now()
   WHERE id = p_guardian_id;
END;
$fn$;

REVOKE ALL ON FUNCTION enrollment_mark_invite_sent(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION enrollment_mark_invite_sent(uuid) TO authenticated;

-- Rok = rok nástupu podle data založení (září+ → příští rok),
-- stejně jako lib/enrollment/rok-zapisu.ts.
WITH roky AS (
  SELECT id, datum_narozeni, melo_odklad,
         (extract(year FROM created_at AT TIME ZONE 'UTC')
          + CASE WHEN extract(month FROM created_at AT TIME ZONE 'UTC') >= 9 THEN 1 ELSE 0 END)::int AS rok
  FROM enrollment_applications
  WHERE typ = 'zapis'
    AND datum_narozeni <> DATE '1970-01-01'
    AND stav IN ('zalozena', 'ceka_na_spoluzastupce', 'dotaznik_rozpracovany',
                 'dotaznik_odeslan', 'k_rozhodnuti')
), nove AS (
  SELECT r.id, k.*
  FROM roky r
  CROSS JOIN LATERAL enrollment_classify_age(
    r.datum_narozeni, r.melo_odklad, r.rok, make_date(r.rok, 9, 1)) k
)
UPDATE enrollment_applications a
SET vekova_kategorie     = n.vekova_kategorie,
    vyzaduje_ppp         = n.vyzaduje_ppp,
    vyzaduje_lekare      = n.vyzaduje_lekare,
    vyzaduje_specialistu = n.vyzaduje_specialistu,
    odklad_rezim         = n.odklad_rezim
FROM nove n
WHERE a.id = n.id;

COMMIT;

-- =============================================================================
-- Ověření:
--   SELECT datum_narozeni, melo_odklad, vekova_kategorie, vyzaduje_ppp, stav
--   FROM enrollment_applications WHERE typ = 'zapis' ORDER BY datum_narozeni;
--   → narození do 31. 8. 2021 (bez odkladu) = bezne_okno
-- =============================================================================
