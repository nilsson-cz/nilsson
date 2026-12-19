-- =============================================================================
-- 207_zamestnanci_nastup.sql
-- Modul Zaměstnanci, F1 Nástup — schéma a RLS (TRD-zamestnanci-F1-2026-12-19 §3).
--
--   A. zamestnanec_nastup      — pozvánka a rozpracovaný osobní dotazník (data jsonb).
--                                Ředitel vše; nový zaměstnanec jen ČTE svůj řádek,
--                                zapisuje výhradně přes RPC (migrace 208).
--   B. zamestnanec_priloha     — metadata příloh dotazníku (soubory v bucketu
--                                zamestnanci, migrace 209; jen admin klient).
--   C. staff_osobni_udaje      — nové sloupce: jádro osobních údajů + zbytek dotazníku
--                                (jsonb). Adresy zaměstnanců záměrně NE v addresses
--                                (TRD T5: addresses_write FOR ALL dává čtení i VP).
--   D. staff_osobni_udaje_zmeny — log změn osobních údajů (plní trigger).
--   E. zamestnanci_nastaveni   — texty prohlášení a GDPR informace (singleton).
--
-- Spustit RUČNĚ v Supabase SQL Editoru celé najednou, před migrací 208.
-- Idempotentní. Bez rovných dvojitých uvozovek. Pak `npm run db:types`.
-- =============================================================================

BEGIN;

-- -----------------------------------------------------------------------------
-- A. zamestnanec_nastup
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS zamestnanec_nastup (
  id                     uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email                  text NOT NULL,
  jmeno                  text NOT NULL,
  prijmeni               text NOT NULL,
  pozice_popis           text,
  planovany_nastup       date,
  stav                   text NOT NULL DEFAULT 'pozvan',
  user_id                uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  pozvanka_plati_do      timestamptz NOT NULL DEFAULT (now() + interval '14 days'),
  pozvanka_odeslana_at   timestamptz,
  pozvanka_pocet         int NOT NULL DEFAULT 0,
  data                   jsonb NOT NULL DEFAULT '{}'::jsonb,
  data_verze             int NOT NULL DEFAULT 1,
  odeslano_at            timestamptz,
  vraceno_at             timestamptz,
  vraceno_duvod          text,
  schvaleno_at           timestamptz,
  schvalil               uuid REFERENCES staff(id) ON DELETE SET NULL,
  staff_id               uuid REFERENCES staff(id) ON DELETE SET NULL,
  formular_podepsan_dne  date,
  zruseno_at             timestamptz,
  zruseno_duvod          text,
  created_by             uuid REFERENCES staff(id) ON DELETE SET NULL,
  created_at             timestamptz NOT NULL DEFAULT now(),
  updated_at             timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT zamestnanec_nastup_email_lower CHECK (email = lower(btrim(email)) AND email <> ''),
  CONSTRAINT zamestnanec_nastup_stav_check CHECK (
    stav IN ('pozvan', 'rozpracovan', 'odeslan', 'vracen', 'schvalen', 'zrusen')
  )
);

COMMENT ON TABLE zamestnanec_nastup IS
  'Nástup nového zaměstnance: pozvánka + osobní dotazník (data jsonb, schéma lib/zamestnanci/dotaznik.ts). '
  'Řádek staff vzniká až schválením (PRD D3). Zaměstnanec zapisuje jen přes RPC nastup_*. Migrace 207.';

CREATE UNIQUE INDEX IF NOT EXISTS zamestnanec_nastup_email_aktivni_uq
  ON zamestnanec_nastup (email) WHERE stav NOT IN ('schvalen', 'zrusen');
CREATE INDEX IF NOT EXISTS zamestnanec_nastup_user_idx ON zamestnanec_nastup (user_id);

DROP TRIGGER IF EXISTS trg_zamestnanec_nastup_updated_at ON zamestnanec_nastup;
CREATE TRIGGER trg_zamestnanec_nastup_updated_at
  BEFORE UPDATE ON zamestnanec_nastup
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

ALTER TABLE zamestnanec_nastup ENABLE ROW LEVEL SECURITY;
ALTER TABLE zamestnanec_nastup FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS zamestnanec_nastup_director ON zamestnanec_nastup;
CREATE POLICY zamestnanec_nastup_director ON zamestnanec_nastup
  FOR ALL USING (is_director()) WITH CHECK (is_director());

DROP POLICY IF EXISTS zamestnanec_nastup_self_select ON zamestnanec_nastup;
CREATE POLICY zamestnanec_nastup_self_select ON zamestnanec_nastup
  FOR SELECT USING (user_id = auth.uid());

REVOKE ALL ON zamestnanec_nastup FROM anon;

-- -----------------------------------------------------------------------------
-- B. zamestnanec_priloha
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS zamestnanec_priloha (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nastup_id      uuid NOT NULL REFERENCES zamestnanec_nastup(id) ON DELETE CASCADE,
  staff_id       uuid REFERENCES staff(id) ON DELETE SET NULL,
  druh           text NOT NULL,
  cesta          text NOT NULL UNIQUE,
  nazev_souboru  text,
  mime           text,
  velikost       int,
  nahral         uuid,
  created_at     timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT zamestnanec_priloha_druh_check CHECK (
    druh IN ('vzdelani', 'rejstrik_trestu', 'lekarsky_posudek', 'zapoctovy_list', 'pobyt', 'jine')
  )
);

COMMENT ON TABLE zamestnanec_priloha IS
  'Přílohy osobního dotazníku (soubor v privátním bucketu zamestnanci, cesta nastup/<nastup_id>/<uuid>.<ext>). '
  'Zapisuje jen server action admin klientem. Migrace 207.';

CREATE INDEX IF NOT EXISTS zamestnanec_priloha_nastup_idx ON zamestnanec_priloha (nastup_id);
CREATE INDEX IF NOT EXISTS zamestnanec_priloha_staff_idx ON zamestnanec_priloha (staff_id);

ALTER TABLE zamestnanec_priloha ENABLE ROW LEVEL SECURITY;
ALTER TABLE zamestnanec_priloha FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS zamestnanec_priloha_director ON zamestnanec_priloha;
CREATE POLICY zamestnanec_priloha_director ON zamestnanec_priloha
  FOR ALL USING (is_director()) WITH CHECK (is_director());

DROP POLICY IF EXISTS zamestnanec_priloha_self_select ON zamestnanec_priloha;
CREATE POLICY zamestnanec_priloha_self_select ON zamestnanec_priloha
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM zamestnanec_nastup n
            WHERE n.id = zamestnanec_priloha.nastup_id AND n.user_id = auth.uid())
    OR (staff_id IS NOT NULL AND staff_id = current_staff_id())
  );

REVOKE ALL ON zamestnanec_priloha FROM anon;

-- -----------------------------------------------------------------------------
-- C. staff_osobni_udaje — jádro + zbytek dotazníku
-- -----------------------------------------------------------------------------
ALTER TABLE staff_osobni_udaje
  ADD COLUMN IF NOT EXISTS titul_pred           text,
  ADD COLUMN IF NOT EXISTS titul_za             text,
  ADD COLUMN IF NOT EXISTS datum_narozeni       date,
  ADD COLUMN IF NOT EXISTS pohlavi              text,
  ADD COLUMN IF NOT EXISTS rodne_prijmeni       text,
  ADD COLUMN IF NOT EXISTS misto_narozeni       text,
  ADD COLUMN IF NOT EXISTS statni_prislusnost   text DEFAULT 'CZ',
  ADD COLUMN IF NOT EXISTS telefon              text,
  ADD COLUMN IF NOT EXISTS adresa_trvala        jsonb,
  ADD COLUMN IF NOT EXISTS adresa_kontaktni     jsonb,
  ADD COLUMN IF NOT EXISTS zdravotni_pojistovna text,
  ADD COLUMN IF NOT EXISTS cislo_uctu           text,
  ADD COLUMN IF NOT EXISTS dotaznik             jsonb NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS dotaznik_verze       int,
  ADD COLUMN IF NOT EXISTS formular_vydan_at    timestamptz;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'staff_osobni_udaje_pohlavi_check') THEN
    ALTER TABLE staff_osobni_udaje
      ADD CONSTRAINT staff_osobni_udaje_pohlavi_check CHECK (pohlavi IS NULL OR pohlavi IN ('Z', 'M'));
  END IF;
END $$;

COMMENT ON COLUMN staff_osobni_udaje.adresa_trvala IS
  'Trvalé bydliště ve tvaru ValidovanaAdresa (obec, ulice, cislo, psc, ruian_kod, country). '
  'Záměrně ne v addresses (TRD Zaměstnanci F1 T5). Migrace 207.';
COMMENT ON COLUMN staff_osobni_udaje.dotaznik IS
  'Zbytek osobního dotazníku (děti, vzdělání, prohlášení, cizinec …), schéma lib/zamestnanci/dotaznik.ts. Migrace 207.';
COMMENT ON COLUMN staff_osobni_udaje.formular_vydan_at IS
  'Kdy ředitel naposledy stáhl formulář pro mzdovou účetní; updated_at > formular_vydan_at = formulář zastaral. Migrace 207.';

-- -----------------------------------------------------------------------------
-- D. Log změn osobních údajů
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS staff_osobni_udaje_zmeny (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  staff_id    uuid NOT NULL REFERENCES staff(id) ON DELETE CASCADE,
  zmenil      uuid,
  zmeneno_at  timestamptz NOT NULL DEFAULT now(),
  zmeny       jsonb NOT NULL
);

COMMENT ON TABLE staff_osobni_udaje_zmeny IS
  'Log změn staff_osobni_udaje: { pole: { stara, nova } }, u dotaznik po klíčích 1. úrovně. '
  'Plní trigger, čte jen ředitel. Migrace 207.';

CREATE INDEX IF NOT EXISTS staff_osobni_udaje_zmeny_staff_idx
  ON staff_osobni_udaje_zmeny (staff_id, zmeneno_at DESC);

ALTER TABLE staff_osobni_udaje_zmeny ENABLE ROW LEVEL SECURITY;
ALTER TABLE staff_osobni_udaje_zmeny FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS staff_osobni_udaje_zmeny_director_select ON staff_osobni_udaje_zmeny;
CREATE POLICY staff_osobni_udaje_zmeny_director_select ON staff_osobni_udaje_zmeny
  FOR SELECT USING (is_director());

REVOKE ALL ON staff_osobni_udaje_zmeny FROM anon;

CREATE OR REPLACE FUNCTION staff_osobni_udaje_loguj_zmeny()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $fn$
DECLARE
  v_old   jsonb := to_jsonb(OLD) - 'updated_at' - 'created_at' - 'formular_vydan_at' - 'dotaznik';
  v_new   jsonb := to_jsonb(NEW) - 'updated_at' - 'created_at' - 'formular_vydan_at' - 'dotaznik';
  v_diff  jsonb := '{}'::jsonb;
  v_k     text;
BEGIN
  FOR v_k IN SELECT jsonb_object_keys(v_old || v_new) LOOP
    IF (v_old -> v_k) IS DISTINCT FROM (v_new -> v_k) THEN
      v_diff := v_diff || jsonb_build_object(v_k, jsonb_build_object('stara', v_old -> v_k, 'nova', v_new -> v_k));
    END IF;
  END LOOP;

  FOR v_k IN SELECT jsonb_object_keys(coalesce(OLD.dotaznik, '{}'::jsonb) || coalesce(NEW.dotaznik, '{}'::jsonb)) LOOP
    IF (OLD.dotaznik -> v_k) IS DISTINCT FROM (NEW.dotaznik -> v_k) THEN
      v_diff := v_diff || jsonb_build_object('dotaznik.' || v_k,
        jsonb_build_object('stara', OLD.dotaznik -> v_k, 'nova', NEW.dotaznik -> v_k));
    END IF;
  END LOOP;

  IF v_diff <> '{}'::jsonb THEN
    INSERT INTO staff_osobni_udaje_zmeny (staff_id, zmenil, zmeny)
    VALUES (NEW.staff_id, auth.uid(), v_diff);
  END IF;
  RETURN NEW;
END;
$fn$;

REVOKE ALL ON FUNCTION staff_osobni_udaje_loguj_zmeny() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_staff_osobni_udaje_zmeny ON staff_osobni_udaje;
CREATE TRIGGER trg_staff_osobni_udaje_zmeny
  AFTER UPDATE ON staff_osobni_udaje
  FOR EACH ROW EXECUTE FUNCTION staff_osobni_udaje_loguj_zmeny();

-- -----------------------------------------------------------------------------
-- E. zamestnanci_nastaveni (singleton)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS zamestnanci_nastaveni (
  id             boolean PRIMARY KEY DEFAULT true,
  prohlaseni_md  text,
  gdpr_md        text,
  updated_at     timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT zamestnanci_nastaveni_singleton CHECK (id)
);

COMMENT ON TABLE zamestnanci_nastaveni IS
  'Nastavení modulu Zaměstnanci (1 řádek): text prohlášení a GDPR informace pro osobní dotazník. '
  'Školně specifické → v DB, ne v repu. Migrace 207.';

INSERT INTO zamestnanci_nastaveni (id) VALUES (true) ON CONFLICT (id) DO NOTHING;

DROP TRIGGER IF EXISTS trg_zamestnanci_nastaveni_updated_at ON zamestnanci_nastaveni;
CREATE TRIGGER trg_zamestnanci_nastaveni_updated_at
  BEFORE UPDATE ON zamestnanci_nastaveni
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

ALTER TABLE zamestnanci_nastaveni ENABLE ROW LEVEL SECURITY;
ALTER TABLE zamestnanci_nastaveni FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS zamestnanci_nastaveni_director ON zamestnanci_nastaveni;
CREATE POLICY zamestnanci_nastaveni_director ON zamestnanci_nastaveni
  FOR ALL USING (is_director()) WITH CHECK (is_director());

DROP POLICY IF EXISTS zamestnanci_nastaveni_cteni ON zamestnanci_nastaveni;
CREATE POLICY zamestnanci_nastaveni_cteni ON zamestnanci_nastaveni
  FOR SELECT USING (
    current_staff_id() IS NOT NULL
    OR EXISTS (SELECT 1 FROM zamestnanec_nastup n
               WHERE n.user_id = auth.uid() AND n.stav NOT IN ('schvalen', 'zrusen'))
  );

REVOKE ALL ON zamestnanci_nastaveni FROM anon;

COMMIT;

-- =============================================================================
-- Ověření (každý dotaz zvlášť, bez úvodních --):
--   SELECT tablename, policyname, cmd FROM pg_policies
--     WHERE tablename IN ('zamestnanec_nastup','zamestnanec_priloha','staff_osobni_udaje_zmeny','zamestnanci_nastaveni')
--     ORDER BY 1, 2;                                     -- 7 řádků
--   SELECT count(*) FROM information_schema.columns
--     WHERE table_name = 'staff_osobni_udaje';           -- 19
--   SELECT * FROM zamestnanci_nastaveni;                 -- 1 řádek, texty NULL
-- =============================================================================
