-- =============================================================================
-- 205_staff_rls_rodne_cislo.sql
-- Modul Zaměstnanci, F0 — zabezpečení tabulky staff před přidáním dalších
-- osobních údajů (ANALYZA-zamestnanci-2026-12-11, nálezy N1 a N2).
--
--   A. N1: zrušit politiku staff_self_update. Neomezovala sloupce
--      (WITH CHECK jen user_id = auth.uid()), takže si zaměstnanec mohl přes
--      PostgREST sám změnit role (např. na director), employment_end, e-mail …
--      Aplikace do staff jako zaměstnanec nikde nezapisuje; zápis zůstává
--      jen řediteli (staff_director_update_all).
--   B. N2: rodné číslo zaměstnance pryč z tabulky staff. Politika
--      staff_team_select_all dává vp/guide/assistant/readonly SELECT na celý
--      řádek, tj. i RČ kolegů. Nová tabulka staff_osobni_udaje (1:1 se staff):
--      ředitel vše, zaměstnanec čte jen svůj řádek. V F1 do ní přibudou další
--      osobní údaje (účet, pojišťovna …).
--   C. Přenos RČ ze staff.birth_number a DROP COLUMN.
--
-- POŘADÍ NASAZENÍ: spustit těsně PŘED mergem PR (kód už čte RČ z nové tabulky;
-- starý kód by po DROP COLUMN na stránce Úvazky v družině nenačetl seznam).
-- Pak `npm run db:types` (výsledek má sedět s ručně upraveným types/database.ts).
-- Spustit RUČNĚ v Supabase SQL Editoru celé najednou. Idempotentní.
-- SQL editor: bez rovných dvojitých uvozovek; DO blok v dolarových uvozovkách.
-- =============================================================================

BEGIN;

-- -----------------------------------------------------------------------------
-- A. Zaměstnanec už nemůže editovat vlastní řádek staff
-- -----------------------------------------------------------------------------
DROP POLICY IF EXISTS staff_self_update ON staff;

-- -----------------------------------------------------------------------------
-- B. Citlivé osobní údaje zaměstnance mimo staff
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS staff_osobni_udaje (
  staff_id      uuid PRIMARY KEY REFERENCES staff(id) ON DELETE CASCADE,
  birth_number  text,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE staff_osobni_udaje IS
  'Citlivé osobní údaje zaměstnance (1:1 se staff). Ředitel čte a zapisuje vše, '
  'zaměstnanec čte jen svůj řádek. Ostatní zaměstnanci nevidí nic (na rozdíl od staff). '
  'Migrace 205 (Zaměstnanci F0).';
COMMENT ON COLUMN staff_osobni_udaje.birth_number IS
  'Rodné číslo zaměstnance (dříve staff.birth_number). Pohlaví pro Z 2-01. Migrace 205.';

DROP TRIGGER IF EXISTS trg_staff_osobni_udaje_updated_at ON staff_osobni_udaje;
CREATE TRIGGER trg_staff_osobni_udaje_updated_at
  BEFORE UPDATE ON staff_osobni_udaje
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

ALTER TABLE staff_osobni_udaje ENABLE ROW LEVEL SECURITY;
ALTER TABLE staff_osobni_udaje FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS staff_osobni_udaje_director ON staff_osobni_udaje;
CREATE POLICY staff_osobni_udaje_director ON staff_osobni_udaje
  FOR ALL USING (is_director()) WITH CHECK (is_director());

DROP POLICY IF EXISTS staff_osobni_udaje_self_select ON staff_osobni_udaje;
CREATE POLICY staff_osobni_udaje_self_select ON staff_osobni_udaje
  FOR SELECT USING (staff_id = current_staff_id());

REVOKE ALL ON staff_osobni_udaje FROM anon;

-- -----------------------------------------------------------------------------
-- C. Přenos RČ a odstranění sloupce ze staff
--    (dynamicky, aby šlo migraci pustit znovu i po DROP COLUMN)
-- -----------------------------------------------------------------------------
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
     WHERE table_schema = 'public' AND table_name = 'staff' AND column_name = 'birth_number'
  ) THEN
    EXECUTE $q$
      INSERT INTO staff_osobni_udaje (staff_id, birth_number)
      SELECT id, birth_number FROM staff WHERE birth_number IS NOT NULL
      ON CONFLICT (staff_id) DO UPDATE SET birth_number = EXCLUDED.birth_number
    $q$;
    -- Bez CASCADE: kdyby na sloupci visel pohled/funkce, migrace spadne a nic se nezmění.
    EXECUTE 'ALTER TABLE staff DROP COLUMN birth_number';
  END IF;
END $$;

COMMIT;

-- -----------------------------------------------------------------------------
-- Ověření (spustit zvlášť):
-- SELECT
--   (SELECT count(*) FROM pg_policies WHERE tablename = 'staff' AND policyname = 'staff_self_update') AS self_update,
--   (SELECT count(*) FROM information_schema.columns WHERE table_name = 'staff' AND column_name = 'birth_number') AS sloupec_rc,
--   (SELECT count(*) FROM pg_policies WHERE tablename = 'staff_osobni_udaje') AS politiky,
--   (SELECT count(*) FROM staff_osobni_udaje WHERE birth_number IS NOT NULL) AS prenesenych_rc;
-- Očekáváno: 0, 0, 2, (počet zaměstnanců s RČ — před migrací zjistit:
--   SELECT count(*) FROM staff WHERE birth_number IS NOT NULL;)
--
-- Zbylé politiky na staff (má zůstat jen SELECT self/director/team + director INSERT/UPDATE):
-- SELECT policyname, cmd FROM pg_policies WHERE tablename = 'staff' ORDER BY policyname;
-- -----------------------------------------------------------------------------
