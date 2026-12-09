-- =============================================================================
-- Migrace 199 — Pravidla a postupy F3/K1: kontrolní otázky (kvíz)
-- Datum: 2026-12-09
-- TRD: Nilsson_documentation/daily_notes/TRD-pravidla-a-postupy-F3-2026-12-09.md (§3)
--
-- A. pravidla_otazka       — 1–5 otázek s výběrem odpovědi u HLAVNÍ verze (minor = 0)
-- B. pravidla_uloz_otazky  — atomické nahrazení sady otázek (ředitel)
-- C. pravidla_potvrzeni    — snímek kvízu (kviz jsonb) + počet pokusů
-- D. pravidla_kviz_ai_log  — evidence návrhů AI (denní limit, K3)
--
-- Správná odpověď nesmí k zaměstnanci: pravidla_otazka čte JEN ředitel.
-- Zaměstnanci otázky (bez správné odpovědi) servíruje server service rolí
-- a vyhodnocuje je tamtéž.
--
-- Idempotentní (IF NOT EXISTS / DROP … IF EXISTS). Po spuštění: npm run db:types.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- A. Otázky
-- -----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS pravidla_otazka (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  verze_id         uuid NOT NULL REFERENCES pravidla_verze(id) ON DELETE CASCADE,
  poradi           smallint NOT NULL CHECK (poradi BETWEEN 1 AND 5),
  text             text NOT NULL CHECK (length(text) BETWEEN 5 AND 500),
  moznosti         text[] NOT NULL CHECK (array_length(moznosti, 1) BETWEEN 2 AND 4),
  spravna          smallint NOT NULL,
  vysvetleni       text CHECK (vysvetleni IS NULL OR length(vysvetleni) <= 500),
  zdroj            text NOT NULL DEFAULT 'rucne' CHECK (zdroj IN ('rucne', 'ai', 'ai_upraveno')),
  upravil_staff_id uuid REFERENCES staff(id),
  updated_at       timestamptz NOT NULL DEFAULT now(),
  UNIQUE (verze_id, poradi),
  CHECK (spravna >= 0 AND spravna < array_length(moznosti, 1))
);

CREATE INDEX IF NOT EXISTS pravidla_otazka_verze_idx ON pravidla_otazka (verze_id);

-- Otázky patří jen k hlavní verzi (minor = 0); drobná verze používá otázky své hlavní.
CREATE OR REPLACE FUNCTION pravidla_otazka_jen_hlavni()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pravidla_verze WHERE id = NEW.verze_id AND minor = 0) THEN
    RAISE EXCEPTION 'Kontrolní otázky patří jen k hlavní verzi (X.0).' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS pravidla_otazka_jen_hlavni ON pravidla_otazka;
CREATE TRIGGER pravidla_otazka_jen_hlavni BEFORE INSERT OR UPDATE OF verze_id ON pravidla_otazka
  FOR EACH ROW EXECUTE FUNCTION pravidla_otazka_jen_hlavni();

ALTER TABLE pravidla_otazka ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON pravidla_otazka FROM anon;

DROP POLICY IF EXISTS pravidla_otazka_reditel ON pravidla_otazka;
CREATE POLICY pravidla_otazka_reditel ON pravidla_otazka
  FOR ALL TO authenticated USING (is_director()) WITH CHECK (is_director());

-- -----------------------------------------------------------------------------
-- B. Uložení sady otázek (ředitel) — delete + insert v jedné transakci
--    p_otazky = [{"text": "...", "moznosti": ["…","…"], "spravna": 0,
--                 "vysvetleni": "…"|null, "zdroj": "rucne"|"ai"|"ai_upraveno"}]
--    Pořadí = pořadí v poli. Prázdné pole = kvíz vypnout.
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION pravidla_uloz_otazky(p_verze_id uuid, p_otazky jsonb)
RETURNS int
LANGUAGE plpgsql
SECURITY INVOKER          -- RLS: projde jen ředitel
SET search_path = public
AS $$
DECLARE
  v_pocet int := coalesce(jsonb_array_length(p_otazky), 0);
BEGIN
  IF NOT is_director() THEN
    RAISE EXCEPTION 'Otázky upravuje jen ředitel.' USING ERRCODE = '42501';
  END IF;
  IF v_pocet > 5 THEN
    RAISE EXCEPTION 'Nejvýš 5 otázek.' USING ERRCODE = '23514';
  END IF;

  DELETE FROM pravidla_otazka WHERE verze_id = p_verze_id;

  INSERT INTO pravidla_otazka (verze_id, poradi, text, moznosti, spravna, vysvetleni, zdroj, upravil_staff_id)
  SELECT p_verze_id,
         o.ord::smallint,
         o.val->>'text',
         ARRAY(SELECT jsonb_array_elements_text(o.val->'moznosti')),
         (o.val->>'spravna')::smallint,
         nullif(o.val->>'vysvetleni', ''),
         coalesce(o.val->>'zdroj', 'rucne'),
         current_staff_id()
    FROM jsonb_array_elements(coalesce(p_otazky, '[]'::jsonb)) WITH ORDINALITY AS o(val, ord);

  RETURN v_pocet;
END;
$$;

REVOKE EXECUTE ON FUNCTION pravidla_uloz_otazky(uuid, jsonb) FROM public, anon;
GRANT  EXECUTE ON FUNCTION pravidla_uloz_otazky(uuid, jsonb) TO authenticated;

-- -----------------------------------------------------------------------------
-- C. Snímek kvízu u potvrzení
--    kviz = [{poradi, text, moznosti, odpoved, spravna}] — NULL = bez kvízu
-- -----------------------------------------------------------------------------

ALTER TABLE pravidla_potvrzeni ADD COLUMN IF NOT EXISTS kviz jsonb;
ALTER TABLE pravidla_potvrzeni ADD COLUMN IF NOT EXISTS kviz_pokusu smallint
  CHECK (kviz_pokusu IS NULL OR kviz_pokusu BETWEEN 1 AND 50);

-- -----------------------------------------------------------------------------
-- D. Log návrhů AI (K3: max 10 denně)
-- -----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS pravidla_kviz_ai_log (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  verze_id   uuid REFERENCES pravidla_verze(id) ON DELETE SET NULL,
  staff_id   uuid REFERENCES staff(id),
  vysledek   text NOT NULL CHECK (vysledek IN ('ok', 'chyba')),
  at         timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS pravidla_kviz_ai_log_at_idx ON pravidla_kviz_ai_log (at);

ALTER TABLE pravidla_kviz_ai_log ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON pravidla_kviz_ai_log FROM anon;

DROP POLICY IF EXISTS pravidla_kviz_ai_log_reditel ON pravidla_kviz_ai_log;
CREATE POLICY pravidla_kviz_ai_log_reditel ON pravidla_kviz_ai_log
  FOR SELECT TO authenticated USING (is_director());

-- -----------------------------------------------------------------------------
-- Ověření (po spuštění):
-- SELECT to_regclass('pravidla_otazka'), to_regclass('pravidla_kviz_ai_log');          -- obě nenulové
-- SELECT column_name FROM information_schema.columns
--  WHERE table_name = 'pravidla_potvrzeni' AND column_name IN ('kviz', 'kviz_pokusu');  -- 2 řádky
-- SELECT proname FROM pg_proc WHERE proname IN ('pravidla_uloz_otazky', 'pravidla_otazka_jen_hlavni'); -- 2 řádky
-- SELECT policyname FROM pg_policies WHERE tablename IN ('pravidla_otazka', 'pravidla_kviz_ai_log'); -- 2 řádky
-- =============================================================================
