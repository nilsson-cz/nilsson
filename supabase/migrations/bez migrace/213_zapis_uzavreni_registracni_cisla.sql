-- =============================================================================
-- 213 — Zápis: registrační čísla + nevratné uzavření přihlášek (PRD 2026-12-30, F1)
-- Spustit ručně v Supabase SQL Editoru PŘED nasazením kódu (nové sloupce + RPC).
-- Migrace jde spustit jen jednou; při chybě se celá vrátí (BEGIN/COMMIT).
--
-- 1) Registrační číslo žádosti o zápis: 4místné „šťastné číslo“ (OEIS A000959)
--    + kontrolní číslice (Dammův algoritmus) = 5 číslic. Losuje se náhodně
--    v okamžiku odeslání žádosti, pak je neměnné a nikdy se neopakuje.
-- 2) Uzavření přihlášek za ročník zápisu je nevratné: po něm nejde žádost
--    o zápis založit, odeslat ani okno znovu otevřít. Přestupů se netýká.
-- 3) Termíny zápisu, nahlížení do spisu a zveřejnění seznamu do nastavení.
--
-- Proč trigger, ne jen kontrola v aplikaci: vlastník žádosti má přes RLS
-- (enrollment_app_owner_all) právo UPDATE na celý řádek, tedy i mimo formulář.
-- =============================================================================

BEGIN;

-- ── Kontrolní číslice ────────────────────────────────────────────────────────

CREATE FUNCTION enrollment_damm(p_cislice text)
RETURNS int
LANGUAGE plpgsql IMMUTABLE STRICT
SET search_path = public
AS $fn$
DECLARE
  -- Kvazigrupa Dammova algoritmu, řádky za sebou
  c_tab constant text :=
    '0317598642'
    '7092154863'
    '4206871359'
    '1750983426'
    '6123045978'
    '3674209581'
    '5869720134'
    '8945362017'
    '9438617205'
    '2581436790';
  v_stav int := 0;
BEGIN
  IF p_cislice !~ '^[0-9]+$' THEN
    RAISE EXCEPTION 'enrollment_damm: očekávám jen číslice';
  END IF;
  FOR i IN 1..length(p_cislice) LOOP
    v_stav := substr(c_tab, v_stav * 10 + substr(p_cislice, i, 1)::int + 1, 1)::int;
  END LOOP;
  RETURN v_stav;  -- 0 = číslo včetně kontrolní číslice je v pořádku
END;
$fn$;

COMMENT ON FUNCTION enrollment_damm(text) IS
  'Dammův algoritmus: kontrolní číslice; nad celým číslem vrací 0, je-li v pořádku.';

-- ── Zásoba čísel ─────────────────────────────────────────────────────────────

CREATE TABLE enrollment_cisla_zasoba (
  cislo text PRIMARY KEY CHECK (cislo ~ '^[0-9]{5}$')
);
ALTER TABLE enrollment_cisla_zasoba ENABLE ROW LEVEL SECURITY;  -- bez politik: jen trigger
REVOKE ALL ON enrollment_cisla_zasoba FROM PUBLIC, anon, authenticated;

COMMENT ON TABLE enrollment_cisla_zasoba IS
  'Zásoba registračních čísel: 4místná šťastná čísla (OEIS A000959) + kontrolní číslice.';

DO $sito$
DECLARE
  a int[];
  k int := 2;
  s int;
BEGIN
  SELECT array_agg(g ORDER BY g) INTO a FROM generate_series(1, 9999, 2) g;
  LOOP
    s := a[k];
    EXIT WHEN s IS NULL OR s > array_length(a, 1);
    SELECT array_agg(x ORDER BY n) INTO a
    FROM unnest(a) WITH ORDINALITY AS t(x, n)
    WHERE n % s <> 0;
    k := k + 1;
  END LOOP;

  INSERT INTO enrollment_cisla_zasoba (cislo)
  SELECT x::text || enrollment_damm(x::text)::text FROM unnest(a) x WHERE x >= 1000;

  IF (SELECT count(*) FROM enrollment_cisla_zasoba) <> 965 THEN
    RAISE EXCEPTION '213: zásoba čísel nesedí (čekám 965)';
  END IF;
END;
$sito$;

-- ── Sloupce ──────────────────────────────────────────────────────────────────

ALTER TABLE enrollment_applications
  ADD COLUMN registracni_cislo text UNIQUE REFERENCES enrollment_cisla_zasoba(cislo),
  ADD COLUMN registracni_cislo_email_at timestamptz;

COMMENT ON COLUMN enrollment_applications.registracni_cislo IS
  'Registrační číslo uchazeče (§ 183 odst. 2 škol. z.). Přiděluje trigger při odeslání '
  'žádosti o zápis, neměnné. Dvojici číslo + jméno nikde nezveřejňovat.';
COMMENT ON COLUMN enrollment_applications.registracni_cislo_email_at IS
  'Kdy odešel e-mail s registračním číslem vlastníkovi žádosti.';

ALTER TABLE enrollment_settings
  ADD COLUMN termin_zapisu date,
  ADD COLUMN termin_nahlizeni date,
  ADD COLUMN termin_seznamu date;

UPDATE enrollment_settings
SET termin_zapisu    = DATE '2027-01-16',
    termin_nahlizeni = DATE '2027-01-18',
    termin_seznamu   = DATE '2027-01-19'
WHERE id = 1;

-- ── Uzávěrky ─────────────────────────────────────────────────────────────────

CREATE TABLE enrollment_uzaverky (
  rok_zapisu   smallint PRIMARY KEY,
  uzavreno_at  timestamptz NOT NULL DEFAULT now(),
  uzavrel      uuid REFERENCES auth.users(id)
);
ALTER TABLE enrollment_uzaverky ENABLE ROW LEVEL SECURITY;
CREATE POLICY enrollment_uzaverky_director_read ON enrollment_uzaverky
  FOR SELECT USING (has_role('director'));
REVOKE ALL ON enrollment_uzaverky FROM PUBLIC, anon, authenticated;
GRANT SELECT ON enrollment_uzaverky TO authenticated;

COMMENT ON TABLE enrollment_uzaverky IS
  'Nevratné uzavření přihlášek k zápisu za ročník (rok nástupu). Zapisuje jen enrollment_uzavrit_zapis().';

-- Rok nástupu podle data: září+ → příští rok (stejně jako lib/enrollment/rok-zapisu.ts).
CREATE FUNCTION enrollment_rok_zapisu(p_kdy timestamptz)
RETURNS smallint
LANGUAGE sql IMMUTABLE
SET search_path = public
AS $fn$
  SELECT (extract(year FROM p_kdy AT TIME ZONE 'UTC')
          + CASE WHEN extract(month FROM p_kdy AT TIME ZONE 'UTC') >= 9 THEN 1 ELSE 0 END)::smallint;
$fn$;

-- Je letošní zápis nevratně uzavřený? Smí číst i rodič (jen ano/ne).
CREATE FUNCTION enrollment_zapis_uzavren()
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
SET row_security = off
AS $fn$
  SELECT EXISTS (SELECT 1 FROM enrollment_uzaverky WHERE rok_zapisu = enrollment_rok_zapisu(now()));
$fn$;
REVOKE ALL ON FUNCTION enrollment_zapis_uzavren() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION enrollment_zapis_uzavren() TO anon, authenticated;

-- ── Doplnění čísel už odeslaným žádostem letošního zápisu ────────────────────

WITH zadosti AS (
  SELECT id, row_number() OVER (ORDER BY random()) AS n
  FROM enrollment_applications
  WHERE typ = 'zapis'
    AND spis_id IS NOT NULL
    AND enrollment_rok_zapisu(created_at) = enrollment_rok_zapisu(now())
), cisla AS (
  SELECT cislo, row_number() OVER (ORDER BY random()) AS n
  FROM enrollment_cisla_zasoba
)
UPDATE enrollment_applications a
SET registracni_cislo = c.cislo
FROM zadosti z JOIN cisla c USING (n)
WHERE a.id = z.id;

-- ── Trigger: přidělení čísla, neměnnost, zákaz po uzavření ───────────────────

CREATE FUNCTION enrollment_hlidat_zapis()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
SET row_security = off
AS $fn$
DECLARE
  v_odeslani boolean;
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.registracni_cislo IS NOT NULL THEN
      RAISE EXCEPTION 'registrační číslo přiděluje systém' USING ERRCODE = '42501';
    END IF;
  ELSE
    IF NEW.registracni_cislo IS DISTINCT FROM OLD.registracni_cislo THEN
      RAISE EXCEPTION 'registrační číslo nelze změnit' USING ERRCODE = '42501';
    END IF;
    IF NEW.typ IS DISTINCT FROM OLD.typ THEN
      RAISE EXCEPTION 'typ žádosti nelze změnit' USING ERRCODE = '42501';
    END IF;
  END IF;

  IF NEW.typ <> 'zapis' THEN
    RETURN NEW;
  END IF;

  -- Odeslání = přechod z rozpracovaných stavů do zpracování školou.
  v_odeslani := NEW.stav IN ('dotaznik_odeslan', 'k_rozhodnuti')
    AND (TG_OP = 'INSERT'
         OR OLD.stav IN ('zalozena', 'ceka_na_spoluzastupce', 'dotaznik_rozpracovany'));

  IF TG_OP = 'INSERT' OR v_odeslani THEN
    -- Stejný zámek bere enrollment_uzavrit_zapis(): uzavření a odeslání se neminou.
    PERFORM pg_advisory_xact_lock(hashtext('enrollment_zapis'));
    IF EXISTS (
      SELECT 1 FROM enrollment_uzaverky
      WHERE rok_zapisu IN (enrollment_rok_zapisu(now()), enrollment_rok_zapisu(NEW.created_at))
    ) THEN
      RAISE EXCEPTION 'ZAPIS_UZAVREN: přihlášky k zápisu jsou uzavřené' USING ERRCODE = '22023';
    END IF;
  END IF;

  IF v_odeslani AND NEW.registracni_cislo IS NULL THEN
    SELECT z.cislo INTO NEW.registracni_cislo
    FROM enrollment_cisla_zasoba z
    WHERE NOT EXISTS (
      SELECT 1 FROM enrollment_applications a WHERE a.registracni_cislo = z.cislo)
    ORDER BY random()
    LIMIT 1;
    IF NEW.registracni_cislo IS NULL THEN
      RAISE EXCEPTION 'došla zásoba registračních čísel';
    END IF;
  END IF;

  RETURN NEW;
END;
$fn$;
REVOKE ALL ON FUNCTION enrollment_hlidat_zapis() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER trg_enrollment_hlidat_zapis
  BEFORE INSERT OR UPDATE ON enrollment_applications
  FOR EACH ROW EXECUTE FUNCTION enrollment_hlidat_zapis();

-- Po uzavření nejde okno znovu otevřít (až pro další ročník, od 1. 9.).
CREATE FUNCTION enrollment_hlidat_okno()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $fn$
BEGIN
  IF NEW.zapis_otevren AND enrollment_zapis_uzavren() THEN
    RAISE EXCEPTION 'ZAPIS_UZAVREN: přihlášky k zápisu jsou nevratně uzavřené' USING ERRCODE = '22023';
  END IF;
  RETURN NEW;
END;
$fn$;
REVOKE ALL ON FUNCTION enrollment_hlidat_okno() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER trg_enrollment_hlidat_okno
  BEFORE UPDATE ON enrollment_settings
  FOR EACH ROW EXECUTE FUNCTION enrollment_hlidat_okno();

-- ── RPC: uzavřít přihlášky ───────────────────────────────────────────────────

CREATE FUNCTION enrollment_uzavrit_zapis(p_rok int)
RETURNS timestamptz
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
SET row_security = off
AS $fn$
DECLARE
  v_kdy timestamptz;
BEGIN
  IF NOT coalesce(has_role('director'), false) THEN
    RAISE EXCEPTION 'enrollment_uzavrit_zapis: pouze ředitel' USING ERRCODE = '42501';
  END IF;
  -- Rok posílá obrazovka: pojistka proti potvrzení staré stránky v jiném ročníku.
  IF p_rok IS DISTINCT FROM enrollment_rok_zapisu(now())::int THEN
    RAISE EXCEPTION 'enrollment_uzavrit_zapis: ročník % není aktuální', p_rok USING ERRCODE = '22023';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtext('enrollment_zapis'));

  INSERT INTO enrollment_uzaverky (rok_zapisu, uzavrel) VALUES (p_rok, auth.uid())
  ON CONFLICT (rok_zapisu) DO NOTHING;

  UPDATE enrollment_settings SET zapis_otevren = false WHERE id = 1;

  SELECT uzavreno_at INTO v_kdy FROM enrollment_uzaverky WHERE rok_zapisu = p_rok;
  RETURN v_kdy;
END;
$fn$;
REVOKE ALL ON FUNCTION enrollment_uzavrit_zapis(int) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION enrollment_uzavrit_zapis(int) TO authenticated;

COMMIT;

-- =============================================================================
-- Ověření:
--   SELECT count(*) FROM enrollment_cisla_zasoba;                          → 965
--   SELECT stav, count(*), count(registracni_cislo) FROM enrollment_applications
--   WHERE typ = 'zapis' GROUP BY stav;
--     → odeslané žádosti letošního zápisu mají číslo, rozpracované ne
--   SELECT enrollment_zapis_uzavren();                                     → false
-- =============================================================================
