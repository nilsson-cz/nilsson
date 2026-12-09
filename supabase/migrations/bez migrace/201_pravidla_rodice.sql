-- =============================================================================
-- 201_pravidla_rodice.sql
-- Pravidla a postupy — seznámení ZÁKONNÝCH ZÁSTUPCŮ se školním řádem v portálu
-- (TRD-pravidla-a-postupy-rodice-2026-12-09, krok R-1).
--
--   A. pravidla_dokument.pro_rodice   — „Seznámit rodiče“ (R2)
--   B. pravidla_potvrzeni_zz          — potvrzení rodičů (samostatně od zaměstnanců)
--   C. pravidla_stav_zz()             — stav zákonný zástupce × dokument (R1, R3)
--   D. RLS
--
-- Bez kvízu, bez e-mailů (rozhodnutí 2026-12-09). Lhůta pevně 30 dní (O-R-1).
-- Závisí na: 195 (pravidla_*), 126 (student_is_attending), current_guardian_id().
-- Idempotentní; spouštět celé najednou v Supabase SQL Editoru.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- A. Dokument pro rodiče
-- -----------------------------------------------------------------------------

ALTER TABLE pravidla_dokument ADD COLUMN IF NOT EXISTS pro_rodice boolean NOT NULL DEFAULT false;

COMMENT ON COLUMN pravidla_dokument.pro_rodice IS
  'Zákonní zástupci potvrzují seznámení s hlavní verzí v portálu (záložka Školní řád). Migrace 201.';

-- -----------------------------------------------------------------------------
-- B. Potvrzení zákonných zástupců
-- -----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS pravidla_potvrzeni_zz (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  verze_id        uuid NOT NULL REFERENCES pravidla_verze(id) ON DELETE RESTRICT,
  guardian_id     uuid REFERENCES guardians(id) ON DELETE RESTRICT,
  jmeno_rucne     text CHECK (jmeno_rucne IS NULL OR btrim(jmeno_rucne) <> ''),
  deti            jsonb,          -- O-R-2: snímek [{jmeno, trida}] v době potvrzení
  potvrzeno_at    timestamptz NOT NULL DEFAULT now(),
  zpusob          text NOT NULL CHECK (zpusob IN ('aplikace', 'papirove')),
  bez_scrollu     boolean NOT NULL DEFAULT false,
  ip              inet,
  user_agent      text,
  poznamka        text,
  zapsal_staff_id uuid REFERENCES staff(id),
  created_at      timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT pravidla_potvrzeni_zz_kdo CHECK ((guardian_id IS NOT NULL) <> (jmeno_rucne IS NOT NULL)),
  CONSTRAINT pravidla_potvrzeni_zz_rucne_papirove CHECK (zpusob = 'papirove' OR guardian_id IS NOT NULL)
);

CREATE UNIQUE INDEX IF NOT EXISTS pravidla_potvrzeni_zz_uniq
  ON pravidla_potvrzeni_zz (verze_id, guardian_id) WHERE guardian_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS pravidla_potvrzeni_zz_guardian_idx ON pravidla_potvrzeni_zz (guardian_id);
CREATE INDEX IF NOT EXISTS pravidla_potvrzeni_zz_verze_idx ON pravidla_potvrzeni_zz (verze_id);

COMMENT ON TABLE pravidla_potvrzeni_zz IS
  'Seznámení zákonných zástupců s dokumentem pro rodiče (portál / papírově). Nemění se ani nemaže; zapisuje jen service role. Migrace 201.';

-- První potvrzení (i rodiče) zamkne verzi — stejný trigger jako u zaměstnanců.
DROP TRIGGER IF EXISTS pravidla_potvrzeni_zz_zamkni ON pravidla_potvrzeni_zz;
CREATE TRIGGER pravidla_potvrzeni_zz_zamkni AFTER INSERT ON pravidla_potvrzeni_zz
  FOR EACH ROW EXECUTE FUNCTION pravidla_potvrzeni_zamkni();

-- -----------------------------------------------------------------------------
-- C. Stav zákonný zástupce × dokument
-- -----------------------------------------------------------------------------
-- Okruh (R1): vazba je_zakonny_zastupce, platná (platnost_do NULL nebo ≥ dnes),
-- dítě do školy chodí (student_is_attending). Účet v portálu není podmínkou —
-- ma_portal říká, jestli může potvrdit sám, nebo ho ředitel řeší papírově.
-- Lhůta (R3, O-R-1): GREATEST(vydání hlavní verze, začátek nejstarší vazby) + 30.

CREATE OR REPLACE FUNCTION pravidla_stav_zz(p_guardian_id uuid DEFAULT NULL)
RETURNS TABLE (
  guardian_id     uuid,
  dokument_id     uuid,
  verze_id        uuid,
  major           int,
  minor           int,
  stav            text,
  lhuta_do        date,
  potvrzeni_id    uuid,
  potvrzeno_at    timestamptz,
  potvrzeno_verze text,
  ma_portal       boolean
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
#variable_conflict use_column
DECLARE
  v_dnes  date := pravidla_dnes();
  v_ja    uuid := current_guardian_id();
  v_filtr uuid := p_guardian_id;
BEGIN
  IF is_director() THEN
    NULL;                                   -- ředitel: kdokoli / všichni
  ELSIF v_ja IS NOT NULL AND (p_guardian_id IS NULL OR p_guardian_id = v_ja) THEN
    v_filtr := v_ja;                        -- rodič: jen sám za sebe
  ELSE
    RAISE EXCEPTION 'Stav ostatních vidí jen ředitel.' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  WITH zz AS (
    SELECT l.guardian_id AS g_id,
           min(COALESCE(l.platnost_od, (l.created_at AT TIME ZONE 'Europe/Prague')::date)) AS od
      FROM student_guardian_links l
     WHERE l.je_zakonny_zastupce
       AND (l.platnost_do IS NULL OR l.platnost_do >= v_dnes)
       AND student_is_attending(l.student_id)
       AND (v_filtr IS NULL OR l.guardian_id = v_filtr)
     GROUP BY l.guardian_id
  ),
  posl AS (            -- nejnovější verze živého dokumentu pro rodiče (vč. připravené)
    SELECT DISTINCT ON (v.dokument_id) v.*
      FROM pravidla_verze v
      JOIN pravidla_dokument d ON d.id = v.dokument_id
     WHERE d.pro_rodice
       AND (d.zruseno_k IS NULL OR d.zruseno_k > v_dnes)
     ORDER BY v.dokument_id, v.major DESC, v.minor DESC
  ),
  vyp AS (
    SELECT zz.g_id, p.dokument_id AS d_id, p.id AS v_id, p.major AS v_major, p.minor AS v_minor,
           GREATEST((h.nahrano_at AT TIME ZONE 'Europe/Prague')::date, zz.od) + 30 AS lhuta
      FROM zz
     CROSS JOIN posl p
      JOIN pravidla_verze h
        ON h.dokument_id = p.dokument_id AND h.major = p.major AND h.minor = 0
  )
  SELECT vyp.g_id, vyp.d_id, vyp.v_id, vyp.v_major, vyp.v_minor,
         CASE
           WHEN pot.id IS NOT NULL THEN 'potvrzeno'
           WHEN v_dnes > vyp.lhuta THEN 'po_lhute'
           ELSE 'ceka'
         END,
         vyp.lhuta,
         pot.id, pot.potvrzeno_at, pot.verze_txt,
         (g.user_id IS NOT NULL)
    FROM vyp
    JOIN guardians g ON g.id = vyp.g_id
    LEFT JOIN LATERAL (
      SELECT pp.id, pp.potvrzeno_at, (pv.major || '.' || pv.minor) AS verze_txt
        FROM pravidla_potvrzeni_zz pp
        JOIN pravidla_verze pv ON pv.id = pp.verze_id
       WHERE pp.guardian_id = vyp.g_id
         AND pv.dokument_id = vyp.d_id
         AND pv.major = vyp.v_major         -- drobná oprava přenáší potvrzení (O-R-4)
       ORDER BY pp.potvrzeno_at DESC
       LIMIT 1
    ) pot ON true;
END;
$$;

COMMENT ON FUNCTION pravidla_stav_zz(uuid) IS
  'Stav seznámení zákonný zástupce × dokument pro rodiče: potvrzeno|ceka|po_lhute, lhůta 30 dní. Rodič jen sám sebe, ředitel všechny. Migrace 201.';

REVOKE EXECUTE ON FUNCTION pravidla_stav_zz(uuid) FROM public, anon;
GRANT  EXECUTE ON FUNCTION pravidla_stav_zz(uuid) TO authenticated;

-- -----------------------------------------------------------------------------
-- D. RLS — čtení vlastní / ředitel; zápis jen service role (žádná policy)
-- -----------------------------------------------------------------------------

ALTER TABLE pravidla_potvrzeni_zz ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON pravidla_potvrzeni_zz FROM anon;

DROP POLICY IF EXISTS pravidla_potvrzeni_zz_select ON pravidla_potvrzeni_zz;
CREATE POLICY pravidla_potvrzeni_zz_select ON pravidla_potvrzeni_zz
  FOR SELECT TO authenticated
  USING (guardian_id = current_guardian_id() OR is_director());

-- pravidla_dokument / pravidla_verze se rodičům NEotevírají: portál čte
-- service rolí až po ověření okruhu (TRD §2.5).

-- =============================================================================
-- Ověření (spustit po migraci):
--
-- SELECT column_name FROM information_schema.columns
--  WHERE table_name = 'pravidla_dokument' AND column_name = 'pro_rodice';          -- 1 řádek
-- SELECT count(*) FROM pravidla_potvrzeni_zz;                                         -- 0
-- SELECT tgname FROM pg_trigger WHERE tgname = 'pravidla_potvrzeni_zz_zamkni';        -- 1 řádek
-- SELECT polname FROM pg_policy WHERE polname = 'pravidla_potvrzeni_zz_select';       -- 1 řádek
-- SELECT proname, prosecdef FROM pg_proc WHERE proname = 'pravidla_stav_zz';          -- prosecdef = true
-- =============================================================================
