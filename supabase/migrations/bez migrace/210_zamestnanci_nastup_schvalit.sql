-- =============================================================================
-- 210_zamestnanci_nastup_schvalit.sql
-- Modul Zaměstnanci, F1 N3 — schválení nástupu (TRD F1 §5, T7).
-- Navazuje na 207–209.
--
--   nastup_schvalit(...) → staff_id   ředitel: z odeslaného dotazníku založí
--     (nebo reaktivuje bývalého) zaměstnance atomicky v jedné transakci:
--     staff + staff_osobni_udaje + staff_roles + staff_groups + staff_discord
--     + přílohy → staff_id + nástup → schvalen.
--
-- Mapování dotazníku na sloupce dělá aplikace (lib/zamestnanci/dotaznik.ts,
-- mapujNaJadro) a předá ho v p_osobni s pevnými klíči; SQL jen zapisuje.
-- Datum podpisu formuláře a „formulář vydán“ zapisuje ředitel přímo přes RLS
-- (zamestnanec_nastup_director, staff_osobni_udaje_director) — RPC netřeba.
--
-- Chybové zprávy začínají kódem NASTUP_* (lib/zamestnanci/nastup.ts).
-- Spustit RUČNĚ v Supabase SQL Editoru celé najednou. Idempotentní
-- (CREATE OR REPLACE). Pak `npm run db:types`.
-- =============================================================================

BEGIN;

CREATE OR REPLACE FUNCTION nastup_schvalit(
  p_id               uuid,
  p_osobni           jsonb,
  p_dotaznik         jsonb,
  p_role             staff_role,
  p_typ              typ_zamestnance,
  p_employment_type  employment_type,
  p_employment_start date,
  p_sekundarni       text[],
  p_group_ids        uuid[],
  p_discord_user_id  text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $fn$
DECLARE
  v_n        zamestnanec_nastup;
  v_staff    uuid;
  v_end      date;
  v_jmeno    text := btrim(coalesce(p_osobni->>'jmeno', ''));
  v_prijmeni text := btrim(coalesce(p_osobni->>'prijmeni', ''));
  v_discord  text := nullif(btrim(coalesce(p_discord_user_id, '')), '');
  v_sek      text[] := coalesce(p_sekundarni, ARRAY[]::text[]);
  v_gid      uuid;
  v_rok      text;
  v_r        text;
BEGIN
  IF NOT is_director() THEN
    RAISE EXCEPTION 'NASTUP_JEN_REDITEL' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_n FROM zamestnanec_nastup WHERE id = p_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'NASTUP_NENALEZEN' USING ERRCODE = 'P0002';
  END IF;
  IF v_n.stav <> 'odeslan' OR v_n.user_id IS NULL THEN
    RAISE EXCEPTION 'NASTUP_NELZE_SCHVALIT' USING ERRCODE = '22023';
  END IF;
  IF p_osobni IS NULL OR jsonb_typeof(p_osobni) <> 'object'
     OR p_dotaznik IS NULL OR jsonb_typeof(p_dotaznik) <> 'object'
     OR v_jmeno = '' OR v_prijmeni = '' THEN
    RAISE EXCEPTION 'NASTUP_NEPLATNA_DATA' USING ERRCODE = '22023';
  END IF;
  IF p_employment_start IS NULL THEN
    RAISE EXCEPTION 'NASTUP_CHYBI_DATUM_NASTUPU' USING ERRCODE = '22023';
  END IF;
  IF v_discord IS NOT NULL AND v_discord !~ '^[0-9]{15,22}$' THEN
    RAISE EXCEPTION 'NASTUP_NEPLATNY_DISCORD' USING ERRCODE = '22023';
  END IF;

  -- Účet už patří jinému zaměstnanci (staff.user_id je UNIQUE)
  IF EXISTS (SELECT 1 FROM staff WHERE user_id = v_n.user_id AND lower(email) <> v_n.email) THEN
    RAISE EXCEPTION 'NASTUP_UCET_JE_ZAMESTNANEC' USING ERRCODE = '23505';
  END IF;

  -- Existující zaměstnanec se stejným e-mailem: aktivní → chyba, bývalý → reaktivace
  SELECT id, employment_end INTO v_staff, v_end
  FROM staff WHERE lower(email) = v_n.email
  FOR UPDATE;

  IF v_staff IS NOT NULL THEN
    IF v_end IS NULL OR v_end >= CURRENT_DATE THEN
      RAISE EXCEPTION 'NASTUP_ZAMESTNANEC_EXISTUJE' USING ERRCODE = '23505';
    END IF;
    UPDATE staff
    SET first_name = v_jmeno, last_name = v_prijmeni,
        role = p_role, typ_zamestnance = p_typ,
        employment_type = p_employment_type,
        employment_start = p_employment_start, employment_end = NULL,
        user_id = v_n.user_id
    WHERE id = v_staff;

    -- staré sekundární role a třídy, které už neplatí, uzavřít
    UPDATE staff_roles
    SET valid_to = greatest(valid_from, p_employment_start - 1)
    WHERE staff_id = v_staff AND valid_to IS NULL AND NOT (role = ANY (v_sek));
    UPDATE staff_groups
    SET valid_to = greatest(valid_from, p_employment_start - 1)
    WHERE staff_id = v_staff AND valid_to IS NULL
      AND NOT (group_id = ANY (coalesce(p_group_ids, ARRAY[]::uuid[])));
  ELSE
    INSERT INTO staff (first_name, last_name, email, role, typ_zamestnance,
                       employment_type, employment_start, user_id)
    VALUES (v_jmeno, v_prijmeni, v_n.email, p_role, p_typ,
            p_employment_type, p_employment_start, v_n.user_id)
    RETURNING id INTO v_staff;
  END IF;

  -- Osobní údaje: jádro do sloupců, zbytek do dotaznik
  INSERT INTO staff_osobni_udaje AS o (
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
    dotaznik_verze = EXCLUDED.dotaznik_verze,
    formular_vydan_at = NULL;

  -- Sekundární role (CHECK staff_roles_role_check hlídá povolené hodnoty)
  FOREACH v_r IN ARRAY v_sek LOOP
    INSERT INTO staff_roles (staff_id, role, valid_from)
    VALUES (v_staff, v_r, p_employment_start)
    ON CONFLICT (staff_id, role) DO UPDATE
      SET valid_from = EXCLUDED.valid_from, valid_to = NULL;
  END LOOP;

  -- Třídy (školní rok bere ze třídy)
  IF p_group_ids IS NOT NULL THEN
    FOREACH v_gid IN ARRAY p_group_ids LOOP
      SELECT school_year INTO v_rok FROM groups WHERE id = v_gid;
      IF NOT FOUND THEN
        RAISE EXCEPTION 'NASTUP_TRIDA_NENALEZENA' USING ERRCODE = 'P0002';
      END IF;
      INSERT INTO staff_groups (staff_id, group_id, school_year, valid_from)
      VALUES (v_staff, v_gid, v_rok, p_employment_start)
      ON CONFLICT (staff_id, group_id, school_year) DO UPDATE
        SET valid_from = EXCLUDED.valid_from, valid_to = NULL;
    END LOOP;
  END IF;

  -- Discord
  IF v_discord IS NOT NULL THEN
    INSERT INTO staff_discord (staff_id, discord_user_id)
    VALUES (v_staff, v_discord)
    ON CONFLICT (staff_id) DO UPDATE SET discord_user_id = EXCLUDED.discord_user_id;
  END IF;

  UPDATE zamestnanec_priloha SET staff_id = v_staff WHERE nastup_id = p_id;

  UPDATE zamestnanec_nastup
  SET stav = 'schvalen', schvaleno_at = now(), schvalil = current_staff_id(), staff_id = v_staff
  WHERE id = p_id;

  RETURN v_staff;
END;
$fn$;

REVOKE ALL ON FUNCTION nastup_schvalit(uuid, jsonb, jsonb, staff_role, typ_zamestnance, employment_type, date, text[], uuid[], text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION nastup_schvalit(uuid, jsonb, jsonb, staff_role, typ_zamestnance, employment_type, date, text[], uuid[], text) TO authenticated;

COMMIT;

-- =============================================================================
-- Ověření (bez úvodních --):
--   SELECT proname, prosecdef FROM pg_proc WHERE proname = 'nastup_schvalit';  -- 1 řádek, true
--   SELECT has_function_privilege('anon',
--     'nastup_schvalit(uuid, jsonb, jsonb, staff_role, typ_zamestnance, employment_type, date, text[], uuid[], text)',
--     'EXECUTE');                                                               -- false
-- =============================================================================
