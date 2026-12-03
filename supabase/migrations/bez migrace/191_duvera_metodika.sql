-- =============================================================================
-- Migrace 191 — Schránka důvěry: soulad s metodikou „Nevypusť duši"
-- Datum: 2026-12-03
--
-- KONTEXT: porovnání s Metodikou pro zavedení a fungování schránky důvěry.
--   1) Nová témata podle kategorií metodiky: komunikace ve škole,
--      vybavení a prostředí, aktivity a zájmy.
--   2) Vyřazení nevhodného příspěvku (vyrazeno_at; pisatel dostane
--      systémovou zprávu) + audit akce 'vyradil'.
--   3) Kontrola fyzické schránky ve dvojici — druhá osoba (např. zástupce
--      školního parlamentu) jako text, není to nutně zaměstnanec.
--   4) duvera_zavazek — elektronické potvrzení závazku mlčenlivosti čtenáře
--      (verze textu; nová verze = nové potvrzení).
--   5) duvera_mesicni_zprava — zveřejněná měsíční zpráva (jen souhrnná čísla,
--      snapshot JSON v okamžiku zveřejnění + komentář). Veřejná stránka
--      /duvera/zpravy ji čte serverem (service role).
--
-- ROZHODNUTÍ: měsíční zpráva počítá VŠECHNY podněty včetně těch, kde je
--   ředitel/metodik vyloučen. Je veřejná (vidí ji kdokoli), obsahuje jen
--   počty, témata s počtem pod 3 se slučují do „dalších témat".
--
-- Spouštět ručně v Supabase SQL editoru, pak `npm run db:types`.
-- SQL editor dashboardu: bez rovných dvojitých uvozovek v textech.
-- =============================================================================

BEGIN;

-- -----------------------------------------------------------------------------
-- 1. Témata
-- -----------------------------------------------------------------------------

ALTER TABLE duvera_podnet DROP CONSTRAINT duvera_podnet_tema_check;
ALTER TABLE duvera_podnet ADD CONSTRAINT duvera_podnet_tema_check
  CHECK (tema IN ('sikana', 'vztahy_trida', 'rodina', 'uceni', 'zdravi',
                  'komunikace', 'vybaveni', 'aktivity', 'napad_pochvala', 'jine'));

-- -----------------------------------------------------------------------------
-- 2. Vyřazení nevhodného příspěvku
-- -----------------------------------------------------------------------------

ALTER TABLE duvera_podnet ADD COLUMN vyrazeno_at TIMESTAMPTZ;
ALTER TABLE duvera_podnet ADD CONSTRAINT duvera_podnet_vyrazeno_uzavreno
  CHECK (vyrazeno_at IS NULL OR stav = 'uzavreno');

COMMENT ON COLUMN duvera_podnet.vyrazeno_at IS
  'Vyřazeno jako nevhodné (urážlivé, bez smyslu). Jen u uzavřených. Migrace 191.';

ALTER TABLE duvera_audit DROP CONSTRAINT duvera_audit_akce_check;
ALTER TABLE duvera_audit ADD CONSTRAINT duvera_audit_akce_check
  CHECK (akce IN ('otevrel', 'odpovedel', 'poznamka', 'eskaloval',
                  'zmenil_stav', 'zmenil_tema', 'zapsal_papir', 'vyradil'));

-- -----------------------------------------------------------------------------
-- 3. Kontrola ve dvojici
-- -----------------------------------------------------------------------------

ALTER TABLE duvera_kontrola ADD COLUMN druha_osoba TEXT
  CHECK (druha_osoba IS NULL OR char_length(druha_osoba) BETWEEN 1 AND 80);

COMMENT ON COLUMN duvera_kontrola.druha_osoba IS
  'Kdo vybíral schránku spolu se zapisujícím (např. zástupce školního parlamentu). Migrace 191.';

-- -----------------------------------------------------------------------------
-- 4. Závazek mlčenlivosti
-- -----------------------------------------------------------------------------

CREATE TABLE duvera_zavazek (
  staff_id      UUID NOT NULL REFERENCES staff(id),
  verze         SMALLINT NOT NULL CHECK (verze >= 1),
  potvrzeno_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (staff_id, verze)
);

COMMENT ON TABLE duvera_zavazek IS
  'Schránka důvěry — elektronické potvrzení závazku mlčenlivosti čtenáře (verze textu v lib/duvera/zavazek.ts). Migrace 191.';

ALTER TABLE duvera_zavazek ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON duvera_zavazek FROM anon;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON duvera_zavazek FROM authenticated;
-- Bez politik pro authenticated → čte a zapisuje jen server (service role).

-- -----------------------------------------------------------------------------
-- 5. Měsíční zpráva
-- -----------------------------------------------------------------------------

CREATE TABLE duvera_mesicni_zprava (
  mesic          DATE PRIMARY KEY CHECK (EXTRACT(DAY FROM mesic) = 1),
  data           JSONB NOT NULL,
  komentar       TEXT CHECK (komentar IS NULL OR char_length(komentar) <= 1500),
  zverejnil      UUID NOT NULL REFERENCES staff(id),
  zverejneno_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

COMMENT ON TABLE duvera_mesicni_zprava IS
  'Schránka důvěry — zveřejněné měsíční zprávy (jen souhrnná čísla, bez obsahu a jmen). Veřejně čte server. Migrace 191.';

ALTER TABLE duvera_mesicni_zprava ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON duvera_mesicni_zprava FROM anon;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON duvera_mesicni_zprava FROM authenticated;

COMMIT;

-- =============================================================================
-- Ověření (po spuštění):
--   SELECT pg_get_constraintdef(oid) FROM pg_constraint WHERE conname = 'duvera_podnet_tema_check';  -- obsahuje komunikace
--   SELECT pg_get_constraintdef(oid) FROM pg_constraint WHERE conname = 'duvera_audit_akce_check';   -- obsahuje vyradil
--   SELECT column_name FROM information_schema.columns
--    WHERE table_name IN ('duvera_podnet', 'duvera_kontrola') AND column_name IN ('vyrazeno_at', 'druha_osoba');  -- 2 řádky
--   SELECT count(*) FROM duvera_zavazek;          -- 0
--   SELECT count(*) FROM duvera_mesicni_zprava;   -- 0
-- =============================================================================
