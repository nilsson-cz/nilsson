-- =============================================================================
-- 211_zamestnanci_osobni_udaje_uloz.sql
-- Modul Zaměstnanci, F1 N4 — zaměstnanec si sám opravuje osobní údaje
-- v Můj profil (TRD F1 §5 osobni_udaje_uloz, §7.3).
-- Navazuje na 207 (staff_osobni_udaje + trigger logu změn).
--
--   osobni_udaje_uloz(p_osobni, p_dotaznik) → text[]
--     přihlášený zaměstnanec, jen vlastní řádek (current_staff_id()).
--     UPSERT jádra + dotaznik; změny zapíše trigger trg_staff_osobni_udaje_zmeny
--     do staff_osobni_udaje_zmeny. Vrací názvy změněných polí (bez hodnot),
--     {nove} při prvním vyplnění, prázdné pole = beze změny. Aplikace podle
--     toho pošle řediteli Discord DM.
--
-- Mapování dotazníku na sloupce dělá aplikace (lib/zamestnanci/dotaznik.ts).
-- Jméno a příjmení se tu nemění (staff.first_name/last_name upravuje ředitel).
--
-- Spustit RUČNĚ v Supabase SQL Editoru celé najednou. Idempotentní
-- (CREATE OR REPLACE). Pak `npm run db:types`.
-- =============================================================================

BEGIN;

CREATE OR REPLACE FUNCTION osobni_udaje_uloz(p_osobni jsonb, p_dotaznik jsonb)
RETURNS text[]
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $fn$
DECLARE
  v_staff uuid := current_staff_id();
  v_novy  boolean;
  v_zmeny jsonb;
BEGIN
  IF v_staff IS NULL THEN
    RAISE EXCEPTION 'NASTUP_NENI_ZAMESTNANEC' USING ERRCODE = '42501';
  END IF;
  IF p_osobni IS NULL OR jsonb_typeof(p_osobni) <> 'object'
     OR p_dotaznik IS NULL OR jsonb_typeof(p_dotaznik) <> 'object' THEN
    RAISE EXCEPTION 'NASTUP_NEPLATNA_DATA' USING ERRCODE = '22023';
  END IF;
  IF octet_length(p_osobni::text) + octet_length(p_dotaznik::text) > 65536 THEN
    RAISE EXCEPTION 'NASTUP_DATA_PRILIS_VELKA' USING ERRCODE = '22023';
  END IF;

  INSERT INTO staff_osobni_udaje (
    staff_id, birth_number, titul_pred, titul_za, datum_narozeni, pohlavi,
    rodne_prijmeni, misto_narozeni, statni_prislusnost, telefon,
    adresa_trvala, adresa_kontaktni, zdravotni_pojistovna, cislo_uctu,
    dotaznik, dotaznik_verze
  ) VALUES (
    v_staff,
    nullif(p_osobni->>'birth_number', ''),
    nullif(p_osobni->>'titul_pred', ''),
    nullif(p_osobni->>'titul_za', ''),
    nullif(p_osobni->>'datum_narozeni', '')::date,
    nullif(p_osobni->>'pohlavi', ''),
    nullif(p_osobni->>'rodne_prijmeni', ''),
    nullif(p_osobni->>'misto_narozeni', ''),
    nullif(p_osobni->>'statni_prislusnost', ''),
    nullif(p_osobni->>'telefon', ''),
    CASE WHEN jsonb_typeof(p_osobni->'adresa_trvala') = 'object' THEN p_osobni->'adresa_trvala' END,
    CASE WHEN jsonb_typeof(p_osobni->'adresa_kontaktni') = 'object' THEN p_osobni->'adresa_kontaktni' END,
    nullif(p_osobni->>'zdravotni_pojistovna', ''),
    nullif(p_osobni->>'cislo_uctu', ''),
    p_dotaznik,
    nullif(p_osobni->>'dotaznik_verze', '')::int
  )
  ON CONFLICT (staff_id) DO UPDATE SET
    birth_number = EXCLUDED.birth_number,
    titul_pred = EXCLUDED.titul_pred,
    titul_za = EXCLUDED.titul_za,
    datum_narozeni = EXCLUDED.datum_narozeni,
    pohlavi = EXCLUDED.pohlavi,
    rodne_prijmeni = EXCLUDED.rodne_prijmeni,
    misto_narozeni = EXCLUDED.misto_narozeni,
    statni_prislusnost = EXCLUDED.statni_prislusnost,
    telefon = EXCLUDED.telefon,
    adresa_trvala = EXCLUDED.adresa_trvala,
    adresa_kontaktni = EXCLUDED.adresa_kontaktni,
    zdravotni_pojistovna = EXCLUDED.zdravotni_pojistovna,
    cislo_uctu = EXCLUDED.cislo_uctu,
    dotaznik = EXCLUDED.dotaznik,
    dotaznik_verze = EXCLUDED.dotaznik_verze
  RETURNING (xmax = 0) INTO v_novy;

  IF v_novy THEN
    RETURN ARRAY['nove'];
  END IF;

  -- Trigger (AFTER UPDATE) zapsal diff ve stejné transakci → zmeneno_at = now()
  SELECT zmeny INTO v_zmeny
  FROM staff_osobni_udaje_zmeny
  WHERE staff_id = v_staff AND zmeneno_at = now()
  ORDER BY zmeneno_at DESC
  LIMIT 1;

  RETURN coalesce(ARRAY(SELECT jsonb_object_keys(v_zmeny) ORDER BY 1), ARRAY[]::text[]);
END;
$fn$;

REVOKE ALL ON FUNCTION osobni_udaje_uloz(jsonb, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION osobni_udaje_uloz(jsonb, jsonb) TO authenticated;

COMMIT;

-- =============================================================================
-- Ověření (bez úvodních --):
--   SELECT proname, prosecdef FROM pg_proc WHERE proname = 'osobni_udaje_uloz';   -- 1 řádek, true
--   SELECT has_function_privilege('anon', 'osobni_udaje_uloz(jsonb, jsonb)', 'EXECUTE');  -- false
-- =============================================================================
