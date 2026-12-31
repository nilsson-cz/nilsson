-- =============================================================================
-- 214 — Zápis: body komise, protokol, losování, hromadné zveřejnění (PRD 2026-12-30, F2)
-- Spustit ručně v Supabase SQL Editoru PŘED nasazením kódu. Vyžaduje migraci 213.
-- Jde spustit jen jednou; při chybě se celá vrátí (BEGIN/COMMIT).
--
-- 1) Komise, vztahy členů k dětem (podjatost, § 14 spr. řádu) a body členů.
--    Člen se vztahem k dítěti ho nemůže bodovat (hlídá DB).
-- 2) Ostatní kritéria a NÁVRH rozhodnutí u každého dítěte. Návrh vidí jen
--    ředitel; stav žádosti (ten čte rodič) se změní až zveřejněním.
-- 3) Protokol: uzavření zamkne body, znovuotevření jen s důvodem do logu.
-- 4) Zveřejnění vydá všechna rozhodnutí najednou, v jedné transakci.
-- =============================================================================

BEGIN;

ALTER TABLE enrollment_settings
  ADD COLUMN kapacita smallint NOT NULL DEFAULT 20 CHECK (kapacita BETWEEN 1 AND 200);

-- ── Tabulky ──────────────────────────────────────────────────────────────────

CREATE TABLE enrollment_komise (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  rok_zapisu  smallint NOT NULL,
  jmeno       text NOT NULL CHECK (btrim(jmeno) <> ''),
  hodnoti     boolean NOT NULL DEFAULT true,
  created_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (rok_zapisu, jmeno)
);
COMMENT ON COLUMN enrollment_komise.hodnoti IS
  'false = body tohoto člena se nezapočítají u nikoho (vztah k uchazeči při převisu).';

CREATE TABLE enrollment_komise_vztahy (
  clen_id         uuid NOT NULL REFERENCES enrollment_komise(id) ON DELETE CASCADE,
  application_id  uuid NOT NULL REFERENCES enrollment_applications(id) ON DELETE CASCADE,
  duvod           text NOT NULL CHECK (btrim(duvod) <> ''),
  created_at      timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (clen_id, application_id)
);
COMMENT ON TABLE enrollment_komise_vztahy IS
  'Vyloučení člena komise u konkrétního dítěte (§ 14 správního řádu).';

CREATE TABLE enrollment_body (
  clen_id         uuid NOT NULL REFERENCES enrollment_komise(id) ON DELETE CASCADE,
  application_id  uuid NOT NULL REFERENCES enrollment_applications(id) ON DELETE CASCADE,
  komunikace      numeric(4,2) NOT NULL CHECK (komunikace    BETWEEN 0 AND 20),
  matematika      numeric(4,2) NOT NULL CHECK (matematika    BETWEEN 0 AND 20),
  grafomotorika   numeric(4,2) NOT NULL CHECK (grafomotorika BETWEEN 0 AND 15),
  socialni        numeric(4,2) NOT NULL CHECK (socialni      BETWEEN 0 AND 15),
  pozornost       numeric(4,2) NOT NULL CHECK (pozornost     BETWEEN 0 AND 10),
  samostatnost    numeric(4,2) NOT NULL CHECK (samostatnost  BETWEEN 0 AND 10),
  updated_at      timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (clen_id, application_id)
);

CREATE TABLE enrollment_hodnoceni (
  application_id  uuid PRIMARY KEY REFERENCES enrollment_applications(id) ON DELETE CASCADE,
  vzdalenost      smallint CHECK (vzdalenost IN (0, 1, 3, 5, 7, 9, 10)),
  sourozenec      boolean NOT NULL DEFAULT false,
  los             int,
  navrh           enrollment_rozhodnuti CHECK (navrh IN
    ('prijat', 'nepryjat_kapacita', 'nepryjat_jiny_duvod', 'odklad', 'stornovano_rodicem', 'nedostavili_se')),
  updated_at      timestamptz NOT NULL DEFAULT now()
);
COMMENT ON COLUMN enrollment_hodnoceni.navrh IS
  'Návrh rozhodnutí, vidí jen ředitel. Platí až zveřejněním (enrollment_zverejnit).';

CREATE TABLE enrollment_rizeni (
  rok_zapisu     smallint PRIMARY KEY,
  protokol_at    timestamptz,
  losovano_at    timestamptz,
  los_pritomni   text,
  zverejneno_at  timestamptz,
  dokument_id    uuid REFERENCES dokumenty(id)
);

CREATE TABLE enrollment_komise_log (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  rok_zapisu  smallint NOT NULL,
  kdy         timestamptz NOT NULL DEFAULT now(),
  kdo         uuid REFERENCES auth.users(id),
  akce        text NOT NULL,
  detail      jsonb NOT NULL DEFAULT '{}'
);

-- ── Práva: všechno jen ředitel ───────────────────────────────────────────────

ALTER TABLE enrollment_komise        ENABLE ROW LEVEL SECURITY;
ALTER TABLE enrollment_komise_vztahy ENABLE ROW LEVEL SECURITY;
ALTER TABLE enrollment_body          ENABLE ROW LEVEL SECURITY;
ALTER TABLE enrollment_hodnoceni     ENABLE ROW LEVEL SECURITY;
ALTER TABLE enrollment_rizeni        ENABLE ROW LEVEL SECURITY;
ALTER TABLE enrollment_komise_log    ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON enrollment_komise, enrollment_komise_vztahy, enrollment_body,
  enrollment_hodnoceni, enrollment_rizeni, enrollment_komise_log FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON enrollment_komise, enrollment_komise_vztahy,
  enrollment_body TO authenticated;
GRANT SELECT, INSERT, UPDATE ON enrollment_hodnoceni TO authenticated;
GRANT SELECT ON enrollment_rizeni, enrollment_komise_log TO authenticated;

CREATE POLICY enrollment_komise_director ON enrollment_komise
  FOR ALL USING (has_role('director')) WITH CHECK (has_role('director'));
CREATE POLICY enrollment_komise_vztahy_director ON enrollment_komise_vztahy
  FOR ALL USING (has_role('director')) WITH CHECK (has_role('director'));
CREATE POLICY enrollment_body_director ON enrollment_body
  FOR ALL USING (has_role('director')) WITH CHECK (has_role('director'));
CREATE POLICY enrollment_hodnoceni_director ON enrollment_hodnoceni
  FOR ALL USING (has_role('director')) WITH CHECK (has_role('director'));
CREATE POLICY enrollment_rizeni_director ON enrollment_rizeni
  FOR SELECT USING (has_role('director'));
CREATE POLICY enrollment_komise_log_director ON enrollment_komise_log
  FOR SELECT USING (has_role('director'));

-- ── Zámky ────────────────────────────────────────────────────────────────────

CREATE FUNCTION enrollment_protokol_uzavren(p_rok smallint)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
SET row_security = off
AS $fn$
  SELECT EXISTS (SELECT 1 FROM enrollment_rizeni WHERE rok_zapisu = p_rok AND protokol_at IS NOT NULL);
$fn$;

-- Komise, vztahy a body: po uzavření protokolu beze změny.
CREATE FUNCTION enrollment_hlidat_komisi()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
SET row_security = off
AS $fn$
DECLARE
  v_radek jsonb := to_jsonb(CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END);
  v_clen  uuid;
  v_app   uuid;
  v_rok   smallint;
BEGIN
  IF TG_TABLE_NAME = 'enrollment_komise' THEN
    v_rok := (v_radek->>'rok_zapisu')::smallint;
    IF TG_OP = 'UPDATE' AND NEW.rok_zapisu IS DISTINCT FROM OLD.rok_zapisu THEN
      RAISE EXCEPTION 'ročník člena komise nelze změnit' USING ERRCODE = '22023';
    END IF;
  ELSE
    v_clen := (v_radek->>'clen_id')::uuid;
    v_app  := (v_radek->>'application_id')::uuid;
    SELECT rok_zapisu INTO v_rok FROM enrollment_komise WHERE id = v_clen;
    IF TG_OP = 'UPDATE' AND (NEW.clen_id, NEW.application_id) IS DISTINCT FROM (OLD.clen_id, OLD.application_id) THEN
      RAISE EXCEPTION 'člena ani dítě u záznamu nelze změnit' USING ERRCODE = '22023';
    END IF;
  END IF;

  -- v_rok NULL = kaskáda po smazání člena, ten už zámkem prošel
  IF v_rok IS NOT NULL AND enrollment_protokol_uzavren(v_rok) THEN
    RAISE EXCEPTION 'PROTOKOL_UZAVREN: protokol komise je uzavřený' USING ERRCODE = '22023';
  END IF;
  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;

  IF TG_TABLE_NAME <> 'enrollment_komise' THEN
    IF NOT EXISTS (
      SELECT 1 FROM enrollment_applications
      WHERE id = v_app AND typ = 'zapis' AND registracni_cislo IS NOT NULL
        AND enrollment_rok_zapisu(created_at) = v_rok
    ) THEN
      RAISE EXCEPTION 'dítě nepatří k zápisu tohoto ročníku' USING ERRCODE = '22023';
    END IF;
  END IF;

  IF TG_TABLE_NAME = 'enrollment_body' THEN
    IF EXISTS (SELECT 1 FROM enrollment_komise_vztahy WHERE clen_id = v_clen AND application_id = v_app) THEN
      RAISE EXCEPTION 'CLEN_VYLOUCEN: člen má k dítěti vztah a nehodnotí ho' USING ERRCODE = '22023';
    END IF;
  ELSIF TG_TABLE_NAME = 'enrollment_komise_vztahy' THEN
    -- Dřív zapsané body vyloučeného člena nesmí v souhrnu zůstat.
    DELETE FROM enrollment_body WHERE clen_id = v_clen AND application_id = v_app;
  END IF;

  RETURN NEW;
END;
$fn$;

CREATE TRIGGER trg_enrollment_komise_zamek
  BEFORE INSERT OR UPDATE OR DELETE ON enrollment_komise
  FOR EACH ROW EXECUTE FUNCTION enrollment_hlidat_komisi();
CREATE TRIGGER trg_enrollment_komise_vztahy_zamek
  BEFORE INSERT OR UPDATE OR DELETE ON enrollment_komise_vztahy
  FOR EACH ROW EXECUTE FUNCTION enrollment_hlidat_komisi();
CREATE TRIGGER trg_enrollment_body_zamek
  BEFORE INSERT OR UPDATE OR DELETE ON enrollment_body
  FOR EACH ROW EXECUTE FUNCTION enrollment_hlidat_komisi();

-- Kritéria se zamknou protokolem, návrh zveřejněním. Los zapisuje jen losování.
CREATE FUNCTION enrollment_hlidat_hodnoceni()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
SET row_security = off
AS $fn$
DECLARE
  v_rok smallint;
  v_insert boolean := TG_OP = 'INSERT';
BEGIN
  IF NOT v_insert AND NEW.application_id IS DISTINCT FROM OLD.application_id THEN
    RAISE EXCEPTION 'dítě u hodnocení nelze změnit' USING ERRCODE = '22023';
  END IF;
  SELECT enrollment_rok_zapisu(created_at) INTO v_rok
  FROM enrollment_applications
  WHERE id = NEW.application_id AND typ = 'zapis' AND registracni_cislo IS NOT NULL;
  IF v_rok IS NULL THEN
    RAISE EXCEPTION 'dítě nemá odeslanou žádost o zápis' USING ERRCODE = '22023';
  END IF;

  IF EXISTS (SELECT 1 FROM enrollment_rizeni WHERE rok_zapisu = v_rok AND zverejneno_at IS NOT NULL) THEN
    RAISE EXCEPTION 'ZAPIS_ZVEREJNEN: výsledky zápisu už jsou zveřejněné' USING ERRCODE = '22023';
  END IF;

  IF current_setting('enrollment.rpc', true) IS DISTINCT FROM '1' THEN
    IF NEW.los IS DISTINCT FROM (CASE WHEN v_insert THEN NULL ELSE OLD.los END) THEN
      RAISE EXCEPTION 'los nelze zapsat ručně' USING ERRCODE = '42501';
    END IF;
    IF enrollment_protokol_uzavren(v_rok) AND (
         NEW.vzdalenost IS DISTINCT FROM (CASE WHEN v_insert THEN NULL ELSE OLD.vzdalenost END)
      OR NEW.sourozenec IS DISTINCT FROM (CASE WHEN v_insert THEN false ELSE OLD.sourozenec END)
    ) THEN
      RAISE EXCEPTION 'PROTOKOL_UZAVREN: protokol komise je uzavřený' USING ERRCODE = '22023';
    END IF;
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END;
$fn$;

CREATE TRIGGER trg_enrollment_hodnoceni_zamek
  BEFORE INSERT OR UPDATE ON enrollment_hodnoceni
  FOR EACH ROW EXECUTE FUNCTION enrollment_hlidat_hodnoceni();

-- Přijetí a nepřijetí u zápisu jen hromadně: rozhodnutí hned mění stav, který
-- čte rodič, a jednotlivé vydání by výsledek prozradilo před zveřejněním.
CREATE FUNCTION enrollment_hlidat_rozhodnuti()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
SET row_security = off
AS $fn$
BEGIN
  IF NEW.rozhodnuti IN ('prijat', 'nepryjat_kapacita', 'nepryjat_jiny_duvod')
     AND current_setting('enrollment.rpc', true) IS DISTINCT FROM '1'
     AND EXISTS (
       SELECT 1 FROM enrollment_applications a
       WHERE a.id = NEW.application_id AND a.typ = 'zapis'
         AND enrollment_rok_zapisu(a.created_at) >= 2027
         AND NOT EXISTS (
           SELECT 1 FROM enrollment_rizeni r
           WHERE r.rok_zapisu = enrollment_rok_zapisu(a.created_at) AND r.zverejneno_at IS NOT NULL)
     ) THEN
    RAISE EXCEPTION 'ZAPIS_NEZVEREJNEN: přijetí a nepřijetí se vydává hromadně při zveřejnění výsledků'
      USING ERRCODE = '22023';
  END IF;
  RETURN NEW;
END;
$fn$;

CREATE TRIGGER trg_enrollment_hlidat_rozhodnuti
  BEFORE INSERT ON enrollment_decisions
  FOR EACH ROW EXECUTE FUNCTION enrollment_hlidat_rozhodnuti();

-- ── RPC: protokol a losování ─────────────────────────────────────────────────

CREATE FUNCTION enrollment_protokol_uzavrit(p_rok int)
RETURNS timestamptz
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
SET row_security = off
AS $fn$
DECLARE
  v_kdy timestamptz;
BEGIN
  IF NOT coalesce(has_role('director'), false) THEN
    RAISE EXCEPTION 'pouze ředitel' USING ERRCODE = '42501';
  END IF;
  PERFORM pg_advisory_xact_lock(hashtext('enrollment_zapis'));
  IF NOT EXISTS (SELECT 1 FROM enrollment_uzaverky WHERE rok_zapisu = p_rok) THEN
    RAISE EXCEPTION 'PRIHLASKY_OTEVRENE: nejdřív uzavřete přihlášky' USING ERRCODE = '22023';
  END IF;

  INSERT INTO enrollment_rizeni (rok_zapisu) VALUES (p_rok) ON CONFLICT DO NOTHING;
  UPDATE enrollment_rizeni SET protokol_at = now() WHERE rok_zapisu = p_rok AND protokol_at IS NULL;
  IF FOUND THEN
    INSERT INTO enrollment_komise_log (rok_zapisu, kdo, akce) VALUES (p_rok, auth.uid(), 'protokol_uzavren');
  END IF;
  SELECT protokol_at INTO v_kdy FROM enrollment_rizeni WHERE rok_zapisu = p_rok;
  RETURN v_kdy;
END;
$fn$;

CREATE FUNCTION enrollment_protokol_otevrit(p_rok int, p_duvod text)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
SET row_security = off
AS $fn$
DECLARE
  v_r enrollment_rizeni%ROWTYPE;
BEGIN
  IF NOT coalesce(has_role('director'), false) THEN
    RAISE EXCEPTION 'pouze ředitel' USING ERRCODE = '42501';
  END IF;
  IF btrim(coalesce(p_duvod, '')) = '' THEN
    RAISE EXCEPTION 'chybí důvod znovuotevření' USING ERRCODE = '22023';
  END IF;
  PERFORM pg_advisory_xact_lock(hashtext('enrollment_zapis'));
  SELECT * INTO v_r FROM enrollment_rizeni WHERE rok_zapisu = p_rok;
  IF v_r.zverejneno_at IS NOT NULL THEN
    RAISE EXCEPTION 'ZAPIS_ZVEREJNEN: výsledky zápisu už jsou zveřejněné' USING ERRCODE = '22023';
  END IF;
  IF v_r.protokol_at IS NULL THEN
    RETURN;
  END IF;

  -- Los zůstává: opakovaným otevřením by šlo losovat, dokud nevyjde žádoucí výsledek.
  UPDATE enrollment_rizeni SET protokol_at = NULL WHERE rok_zapisu = p_rok;
  -- Návrhy podle starého pořadí by po opravě bodů neplatily.
  UPDATE enrollment_hodnoceni h SET navrh = NULL
  FROM enrollment_applications a
  WHERE a.id = h.application_id AND enrollment_rok_zapisu(a.created_at) = p_rok
    AND h.navrh IN ('prijat', 'nepryjat_kapacita');
  INSERT INTO enrollment_komise_log (rok_zapisu, kdo, akce, detail)
  VALUES (p_rok, auth.uid(), 'protokol_otevren',
          jsonb_build_object('duvod', btrim(p_duvod), 'uzavren_byl', v_r.protokol_at));
END;
$fn$;

-- Jeden los pro všechny děti; použije se jen tam, kde nerozhodnou body ani sourozenec.
CREATE FUNCTION enrollment_losovat(p_rok int, p_pritomni text)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
SET row_security = off
AS $fn$
BEGIN
  IF NOT coalesce(has_role('director'), false) THEN
    RAISE EXCEPTION 'pouze ředitel' USING ERRCODE = '42501';
  END IF;
  IF btrim(coalesce(p_pritomni, '')) = '' THEN
    RAISE EXCEPTION 'chybí, kdo byl u losování' USING ERRCODE = '22023';
  END IF;
  PERFORM pg_advisory_xact_lock(hashtext('enrollment_zapis'));
  IF NOT enrollment_protokol_uzavren(p_rok::smallint) THEN
    RAISE EXCEPTION 'PROTOKOL_OTEVREN: nejdřív uzavřete protokol' USING ERRCODE = '22023';
  END IF;
  UPDATE enrollment_rizeni SET losovano_at = now(), los_pritomni = btrim(p_pritomni)
  WHERE rok_zapisu = p_rok AND losovano_at IS NULL;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'UZ_LOSOVANO: losovalo se už jednou, los nejde opakovat' USING ERRCODE = '22023';
  END IF;

  PERFORM set_config('enrollment.rpc', '1', true);
  INSERT INTO enrollment_hodnoceni (application_id, los)
  SELECT id, row_number() OVER (ORDER BY gen_random_uuid())
  FROM enrollment_applications
  WHERE typ = 'zapis' AND registracni_cislo IS NOT NULL AND enrollment_rok_zapisu(created_at) = p_rok
  ON CONFLICT (application_id) DO UPDATE SET los = EXCLUDED.los;
  PERFORM set_config('enrollment.rpc', '', true);

  INSERT INTO enrollment_komise_log (rok_zapisu, kdo, akce, detail)
  SELECT p_rok, auth.uid(), 'losovani', jsonb_build_object(
    'pritomni', btrim(p_pritomni),
    'poradi', (SELECT jsonb_agg(a.registracni_cislo ORDER BY h.los)
               FROM enrollment_hodnoceni h JOIN enrollment_applications a ON a.id = h.application_id
               WHERE enrollment_rok_zapisu(a.created_at) = p_rok AND h.los IS NOT NULL));
END;
$fn$;

-- ── RPC: zveřejnění ──────────────────────────────────────────────────────────
-- Vydá rozhodnutí všem nerozhodnutým žádostem ročníku podle návrhu. Buď projde
-- všechno, nebo nic. p_prijato = počet přijatých z obrazovky (pojistka proti
-- potvrzení staré stránky), p_duvody = { application_id: text odůvodnění }.

CREATE FUNCTION enrollment_zverejnit(
  p_rok int, p_prijato int, p_skolni_rok text, p_nastup date, p_duvody jsonb DEFAULT '{}'
)
RETURNS int
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
SET row_security = off
AS $fn$
DECLARE
  v_r         enrollment_rizeni%ROWTYPE;
  v_s         enrollment_settings%ROWTYPE;
  v_dnes      date := (now() AT TIME ZONE 'Europe/Prague')::date;
  v_dokument  uuid;
  v_bez       int;
  v_prijato   int;
  v_celkem    int := 0;
  v           record;
BEGIN
  IF NOT coalesce(has_role('director'), false) THEN
    RAISE EXCEPTION 'pouze ředitel' USING ERRCODE = '42501';
  END IF;
  PERFORM pg_advisory_xact_lock(hashtext('enrollment_zapis'));

  SELECT * INTO v_r FROM enrollment_rizeni WHERE rok_zapisu = p_rok;
  SELECT * INTO v_s FROM enrollment_settings WHERE id = 1;
  IF v_r.zverejneno_at IS NOT NULL THEN
    RAISE EXCEPTION 'ZAPIS_ZVEREJNEN: výsledky zápisu už jsou zveřejněné' USING ERRCODE = '22023';
  END IF;
  IF v_r.protokol_at IS NULL THEN
    RAISE EXCEPTION 'PROTOKOL_OTEVREN: nejdřív uzavřete protokol' USING ERRCODE = '22023';
  END IF;
  -- § 36 odst. 3 spr. řádu: rozhodnout až po možnosti vyjádřit se k podkladům.
  IF v_s.termin_nahlizeni IS NULL OR v_s.termin_seznamu IS NULL
     OR v_dnes <= v_s.termin_nahlizeni OR v_dnes < v_s.termin_seznamu THEN
    RAISE EXCEPTION 'PRED_TERMINEM: zveřejnit jde až po nahlížení do spisu a v termínu seznamu' USING ERRCODE = '22023';
  END IF;

  SELECT count(*) FILTER (WHERE h.navrh IS NULL), count(*) FILTER (WHERE h.navrh = 'prijat')
  INTO v_bez, v_prijato
  FROM enrollment_applications a LEFT JOIN enrollment_hodnoceni h ON h.application_id = a.id
  WHERE a.typ = 'zapis' AND a.stav IN ('dotaznik_odeslan', 'k_rozhodnuti')
    AND enrollment_rok_zapisu(a.created_at) = p_rok;
  IF v_bez > 0 THEN
    RAISE EXCEPTION 'CHYBI_NAVRH: % dětí nemá návrh rozhodnutí', v_bez USING ERRCODE = '22023';
  END IF;
  IF v_prijato IS DISTINCT FROM p_prijato THEN
    RAISE EXCEPTION 'STARA_STRANKA: návrh se mezitím změnil' USING ERRCODE = '22023';
  END IF;
  IF v_prijato > v_s.kapacita THEN
    RAISE EXCEPTION 'NAD_KAPACITU: přijatých je %, míst %', v_prijato, v_s.kapacita USING ERRCODE = '22023';
  END IF;

  PERFORM set_config('enrollment.rpc', '1', true);
  FOR v IN
    SELECT a.id, a.registracni_cislo, h.navrh
    FROM enrollment_applications a JOIN enrollment_hodnoceni h ON h.application_id = a.id
    WHERE a.typ = 'zapis' AND a.stav IN ('dotaznik_odeslan', 'k_rozhodnuti')
      AND enrollment_rok_zapisu(a.created_at) = p_rok
    ORDER BY a.registracni_cislo
  LOOP
    BEGIN
      -- Rodič dvojčat (nebo dřívější rodič školy) už může mít záznam: bez
      -- napojení by ho převod zakládal znovu a narazil na jedinečný účet.
      UPDATE enrollment_guardians eg SET existujici_guardian_id = g.id
      FROM guardians g
      WHERE eg.application_id = v.id AND eg.existujici_guardian_id IS NULL
        AND eg.auth_user_id IS NOT NULL AND g.user_id = eg.auth_user_id;

      PERFORM enrollment_record_decision(
        v.id, v.navrh, nullif(p_duvody->>(v.id::text), ''),
        CASE WHEN v.navrh = 'prijat' THEN p_skolni_rok END,
        CASE WHEN v.navrh = 'prijat' THEN p_nastup END);
      v_celkem := v_celkem + 1;
    EXCEPTION WHEN OTHERS THEN
      RAISE EXCEPTION 'ROZHODNUTI_SELHALO: číslo %: %', v.registracni_cislo, SQLERRM USING ERRCODE = '22023';
    END;
  END LOOP;
  PERFORM set_config('enrollment.rpc', '', true);

  -- Hromadné rozhodnutí se seznamem čísel má vlastní číslo jednací.
  INSERT INTO dokumenty (vecna_skupina_id, smer, predmet, stav, zpusob_vyrizeni, datum_vyrizeni)
  SELECT id, 'vlastni', format('Rozhodnutí o přijetí, seznam registračních čísel (zápis %s)', p_rok),
         'vyrizeno', 'rozhodnuti_vydano', v_dnes
  FROM vecne_skupiny WHERE spis_znak = '3.1'
  RETURNING id INTO v_dokument;
  IF v_dokument IS NULL THEN
    RAISE EXCEPTION 'chybí věcná skupina 3.1' USING ERRCODE = '22023';
  END IF;

  UPDATE enrollment_rizeni SET zverejneno_at = now(), dokument_id = v_dokument WHERE rok_zapisu = p_rok;
  INSERT INTO enrollment_komise_log (rok_zapisu, kdo, akce, detail)
  VALUES (p_rok, auth.uid(), 'zverejneno', jsonb_build_object('rozhodnuti', v_celkem, 'prijato', v_prijato));
  RETURN v_celkem;
END;
$fn$;

REVOKE ALL ON FUNCTION enrollment_protokol_uzavren(smallint), enrollment_hlidat_komisi(),
  enrollment_hlidat_hodnoceni(), enrollment_hlidat_rozhodnuti() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION enrollment_protokol_uzavrit(int), enrollment_protokol_otevrit(int, text),
  enrollment_losovat(int, text), enrollment_zverejnit(int, int, text, date, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION enrollment_protokol_uzavrit(int), enrollment_protokol_otevrit(int, text),
  enrollment_losovat(int, text), enrollment_zverejnit(int, int, text, date, jsonb) TO authenticated;

COMMIT;

-- =============================================================================
-- Ověření:
--   SELECT kapacita FROM enrollment_settings;                 → 20
--   SELECT count(*) FROM enrollment_rizeni;                   → 0
--   SELECT tgname FROM pg_trigger WHERE tgname LIKE 'trg_enrollment_%zamek'
--      OR tgname = 'trg_enrollment_hlidat_rozhodnuti';        → 5 řádků
-- =============================================================================
