-- =============================================================================
-- Migrace 193 — Odchody ze školy F2: denní výjimka odchodu
-- Datum: 2026-12-07
-- PRD: Nilsson_documentation/daily_notes/PRD-odchody-ze-skoly-2026-12-06.md (D4–D8, D13, D14)
--
-- Závislosti: 192 (pověření, osoby, odchod_efektivni), 079 (druzina_denni_zmeny,
--   druzina_den_stav, druzina_school_year, druzina_is_school_day).
--
-- Co dělá:
--   1. odchod_nastaveni (singleton) — časová okna (oběd, provoz ŠD), lhůta
--      eskalace, kdo dostává výjimky v okně oběda, stav ranního souhrnu.
--   2. odchod_vyjimka — jednorázová změna odchodu na den (bez uzávěrky 22:00,
--      zadat/zrušit lze do času odchodu). Převzetí personálem, eskalace.
--   3. odchod_discord_zprava — log zpráv bota v #odchody (úprava, úklid po 14 dnech).
--   4. D14: výjimka s odchodem před začátkem ŠD dítě na ten den odhlásí z družiny
--      (i po uzávěrce); zrušení/změna výjimky původní stav vrátí.
--   5. RPC: odchod_vyjimka_set, odchod_vyjimka_zrusit, odchod_vyjimka_prevzit;
--      odchod_efektivni nově zahrnuje výjimky; odchod_portal vrací výjimky;
--      odchod_kde + odchod_prijemci (jen service role) pro Discord.
--
-- Spouštět ručně v Supabase SQL editoru (celý soubor), pak `npm run db:types`.
-- Plánování ticku (pg_cron) je v samostatné migraci 194 — AŽ PO NASAZENÍ kódu.
-- =============================================================================

BEGIN;

-- -----------------------------------------------------------------------------
-- 1. Nastavení (singleton)
-- -----------------------------------------------------------------------------

CREATE TABLE odchod_nastaveni (
  id                  SMALLINT    PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  obed_od             TIME        NOT NULL DEFAULT '11:30',
  obed_do             TIME        NOT NULL DEFAULT '13:30',
  druzina_od          TIME        NOT NULL DEFAULT '13:30',
  druzina_do          TIME        NOT NULL DEFAULT '17:00',
  eskalace_min        INT         NOT NULL DEFAULT 15 CHECK (eskalace_min BETWEEN 5 AND 120),
  -- Kdo dostává výjimky v okně oběda (asistentka + vychovatelka ŠD). Prázdné = vychovatelé.
  obed_staff_ids      UUID[]      NOT NULL DEFAULT '{}',
  souhrn_cas          TIME        NOT NULL DEFAULT '07:30',
  souhrn_odeslan_den  DATE,
  uklid_den           DATE,
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO odchod_nastaveni (id) VALUES (1);

COMMENT ON TABLE odchod_nastaveni IS
  'Nastavení modulu Odchody (singleton id=1): okna oběda a ŠD (určují, komu výjimka jde), lhůta eskalace, příjemci v okně oběda, stav ranního souhrnu a úklidu Discordu. Migrace 193.';

ALTER TABLE odchod_nastaveni ENABLE ROW LEVEL SECURITY;
ALTER TABLE odchod_nastaveni FORCE  ROW LEVEL SECURITY;
CREATE POLICY "odchod_nastaveni_select_staff" ON odchod_nastaveni
  FOR SELECT USING (current_staff_id() IS NOT NULL);
CREATE POLICY "odchod_nastaveni_update_director" ON odchod_nastaveni
  FOR UPDATE USING (is_director()) WITH CHECK (is_director());

-- -----------------------------------------------------------------------------
-- 2. Denní výjimka
-- -----------------------------------------------------------------------------

CREATE TABLE odchod_vyjimka (
  id                 UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id         UUID        NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  datum              DATE        NOT NULL,
  cas                TIME        NOT NULL,
  zpusob             TEXT        NOT NULL CHECK (zpusob IN ('zz', 'osoba', 'jina_osoba', 'samo')),
  osoba_id           UUID        REFERENCES poverena_osoba(id) ON DELETE SET NULL,
  jina_jmeno         TEXT,
  jina_telefon       TEXT,
  jina_vztah         TEXT,
  poznamka           TEXT,
  zdroj              TEXT        NOT NULL CHECK (zdroj IN ('portal', 'telefon', 'osobne', 'email')),
  zadal_guardian_id  UUID        REFERENCES guardians(id) ON DELETE SET NULL,
  zadal_staff_id     UUID        REFERENCES staff(id)     ON DELETE SET NULL,
  prevzal_staff_id   UUID        REFERENCES staff(id)     ON DELETE SET NULL,
  prevzato_at        TIMESTAMPTZ,
  prevzato_kanal     TEXT        CHECK (prevzato_kanal IN ('discord', 'is')),
  eskalovano_at      TIMESTAMPTZ,
  -- D14: stav denní změny družiny před odhlášením (NULL = výjimka ŠD neměnila).
  --   {"existoval": bool, "prihlasen": bool|null, "poznamka": text|null}
  druzina_puvodni    JSONB,
  zruseno_at         TIMESTAMPTZ,
  nahrazeno_id       UUID        REFERENCES odchod_vyjimka(id) ON DELETE SET NULL,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT chk_vyjimka_osoba CHECK (osoba_id IS NULL OR zpusob = 'osoba'),
  CONSTRAINT chk_vyjimka_jina  CHECK (
    zpusob <> 'jina_osoba'
    OR (btrim(coalesce(jina_jmeno, '')) <> '' AND btrim(coalesce(jina_telefon, '')) <> '')
  )
);

COMMENT ON TABLE odchod_vyjimka IS
  'Jednorázová změna odchodu žáka na den (přebíjí trvalé pověření). Aktivní = zruseno_at IS NULL, nejvýš jedna na žáka a den. Převzetí personálem (Discord/IS), eskalace nepřevzaté. Migrace 193.';

CREATE UNIQUE INDEX ux_odchod_vyjimka_aktivni
  ON odchod_vyjimka (student_id, datum) WHERE zruseno_at IS NULL;
CREATE INDEX idx_odchod_vyjimka_datum ON odchod_vyjimka (datum) WHERE zruseno_at IS NULL;

ALTER TABLE odchod_vyjimka ENABLE ROW LEVEL SECURITY;
ALTER TABLE odchod_vyjimka FORCE  ROW LEVEL SECURITY;
CREATE POLICY "odchod_vyjimka_select_staff" ON odchod_vyjimka
  FOR SELECT USING (can_read_student_ext(student_id));

-- -----------------------------------------------------------------------------
-- 3. Log zpráv bota v #odchody
-- -----------------------------------------------------------------------------

CREATE TABLE odchod_discord_zprava (
  id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  channel_id  TEXT        NOT NULL,
  message_id  TEXT        NOT NULL,
  druh        TEXT        NOT NULL CHECK (druh IN ('vyjimka', 'eskalace', 'souhrn', 'povereni')),
  vyjimka_id  UUID        REFERENCES odchod_vyjimka(id) ON DELETE SET NULL,
  smazano_at  TIMESTAMPTZ,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_odchod_discord_vyjimka ON odchod_discord_zprava (vyjimka_id);
CREATE INDEX idx_odchod_discord_uklid ON odchod_discord_zprava (created_at) WHERE smazano_at IS NULL;

COMMENT ON TABLE odchod_discord_zprava IS
  'Zprávy bota v kanálu #odchody — kvůli úpravě (převzato/zrušeno) a úklidu po 14 dnech. Jen service role. Migrace 193.';

ALTER TABLE odchod_discord_zprava ENABLE ROW LEVEL SECURITY;
ALTER TABLE odchod_discord_zprava FORCE  ROW LEVEL SECURITY;
-- Bez politik: čte a píše jen service role (Discord bot, tick).

-- -----------------------------------------------------------------------------
-- 4. Interní pomocníci
-- -----------------------------------------------------------------------------

-- Teď v Praze jako čas (pro hlídání „do času odchodu").
CREATE OR REPLACE FUNCTION odchod_ted_cas()
RETURNS TIME
LANGUAGE sql STABLE
SET search_path = public
AS $$
  SELECT (now() AT TIME ZONE 'Europe/Prague')::time;
$$;

-- Kde dítě v daný čas je: druzina (přihlášené do ŠD a čas v provozu ŠD),
-- obed (okno oběda), vyucovani (před obědem), jinak skola.
CREATE OR REPLACE FUNCTION odchod_kde(p_student_id UUID, p_datum DATE, p_cas TIME)
RETURNS TEXT
LANGUAGE plpgsql STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  n   odchod_nastaveni%ROWTYPE;
  v_sd BOOLEAN;
BEGIN
  SELECT * INTO n FROM odchod_nastaveni WHERE id = 1;
  SELECT s.ocekavano INTO v_sd FROM druzina_den_stav(p_student_id, p_datum) s;
  IF coalesce(v_sd, false) AND p_cas >= n.druzina_od THEN
    RETURN 'druzina';
  END IF;
  IF p_cas >= n.obed_od AND p_cas < n.obed_do THEN
    RETURN 'obed';
  END IF;
  IF p_cas < n.obed_od THEN
    RETURN 'vyucovani';
  END IF;
  RETURN 'skola';
END;
$$;

-- Komu výjimka jde (D6) — podle toho, kde dítě je v daných časech (původní i nový).
-- Vrací aktivní zaměstnance + jejich Discord ID (může chybět). Jen service role.
CREATE OR REPLACE FUNCTION odchod_prijemci(p_student_id UUID, p_datum DATE, p_casy TIME[])
RETURNS TABLE (staff_id UUID, jmeno TEXT, discord_user_id TEXT, kde TEXT)
LANGUAGE plpgsql STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  n       odchod_nastaveni%ROWTYPE;
  v_rok   TEXT := druzina_school_year(p_datum);
  v_kde   TEXT;
  v_cas   TIME;
  v_ids   UUID[] := '{}';
  v_kdes  TEXT[] := '{}';
  v_part  UUID[];
BEGIN
  SELECT * INTO n FROM odchod_nastaveni WHERE id = 1;

  FOREACH v_cas IN ARRAY p_casy LOOP
    CONTINUE WHEN v_cas IS NULL;
    v_kde := odchod_kde(p_student_id, p_datum, v_cas);
    v_kdes := v_kdes || v_kde;

    IF v_kde IN ('vyucovani', 'skola') THEN
      -- Průvodce třídy (fallback: kdokoli přiřazený ke třídě).
      SELECT array_agg(DISTINCT sg.staff_id) INTO v_part
        FROM group_memberships gm
        JOIN staff_groups sg ON sg.group_id = gm.group_id AND sg.school_year = v_rok
        JOIN staff s ON s.id = sg.staff_id AND s.role = 'guide'
       WHERE gm.student_id = p_student_id AND gm.school_year = v_rok
         AND (gm.valid_to IS NULL OR gm.valid_to >= p_datum)
         AND (sg.valid_to IS NULL OR sg.valid_to >= p_datum);
      IF v_part IS NULL THEN
        SELECT array_agg(DISTINCT sg.staff_id) INTO v_part
          FROM group_memberships gm
          JOIN staff_groups sg ON sg.group_id = gm.group_id AND sg.school_year = v_rok
         WHERE gm.student_id = p_student_id AND gm.school_year = v_rok
         AND (gm.valid_to IS NULL OR gm.valid_to >= p_datum)
         AND (sg.valid_to IS NULL OR sg.valid_to >= p_datum);
      END IF;
    ELSIF v_kde = 'obed' AND array_length(n.obed_staff_ids, 1) IS NOT NULL THEN
      v_part := n.obed_staff_ids;
    ELSE
      -- druzina, nebo oběd bez nastavených lidí → vychovatelé.
      SELECT array_agg(DISTINCT sr.staff_id) INTO v_part
        FROM staff_roles sr
       WHERE sr.role = 'vychovatel'
         AND sr.valid_from <= p_datum
         AND (sr.valid_to IS NULL OR sr.valid_to >= p_datum);
    END IF;

    v_ids := v_ids || coalesce(v_part, '{}');
  END LOOP;

  RETURN QUERY
  SELECT s.id, btrim(s.first_name || ' ' || s.last_name), sd.discord_user_id,
         array_to_string(ARRAY(SELECT DISTINCT unnest(v_kdes)), ',')
    FROM staff s
    LEFT JOIN staff_discord sd ON sd.staff_id = s.id
   WHERE s.id = ANY (v_ids)
     AND (s.employment_end IS NULL OR s.employment_end >= p_datum)
     AND s.role <> 'readonly';

  -- Nikdo dohledatelný → ředitel.
  IF NOT FOUND THEN
    RETURN QUERY
    SELECT s.id, btrim(s.first_name || ' ' || s.last_name), sd.discord_user_id, 'reditel'::TEXT
      FROM staff s
      LEFT JOIN staff_discord sd ON sd.staff_id = s.id
     WHERE s.role = 'director'
       AND (s.employment_end IS NULL OR s.employment_end >= p_datum);
  END IF;
END;
$$;

-- D14: odhlásí dítě z ŠD na den (bez ohledu na uzávěrku) a vrátí snapshot původního stavu.
CREATE OR REPLACE FUNCTION odchod_druzina_odhlasit(p_student_id UUID, p_datum DATE)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_row druzina_denni_zmeny%ROWTYPE;
  v_snap JSONB;
BEGIN
  SELECT * INTO v_row FROM druzina_denni_zmeny WHERE student_id = p_student_id AND datum = p_datum;
  v_snap := CASE WHEN v_row.id IS NULL
                 THEN jsonb_build_object('existoval', false)
                 ELSE jsonb_build_object('existoval', true, 'prihlasen', v_row.prihlasen, 'poznamka', v_row.poznamka_odchod)
            END;

  INSERT INTO druzina_denni_zmeny (student_id, datum, prihlasen, poznamka_odchod, school_year, created_by)
  VALUES (p_student_id, p_datum, false, v_row.poznamka_odchod, druzina_school_year(p_datum), auth.uid())
  ON CONFLICT (student_id, datum) DO UPDATE
    SET prihlasen = false, updated_at = now();

  RETURN v_snap;
END;
$$;

-- D14: vrátí stav ŠD podle snapshotu.
CREATE OR REPLACE FUNCTION odchod_druzina_obnovit(p_student_id UUID, p_datum DATE, p_snap JSONB)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF p_snap IS NULL THEN
    RETURN;
  END IF;
  IF NOT coalesce((p_snap->>'existoval')::BOOLEAN, false) THEN
    DELETE FROM druzina_denni_zmeny WHERE student_id = p_student_id AND datum = p_datum;
  ELSE
    UPDATE druzina_denni_zmeny
       SET prihlasen = (p_snap->>'prihlasen')::BOOLEAN,
           poznamka_odchod = p_snap->>'poznamka',
           updated_at = now()
     WHERE student_id = p_student_id AND datum = p_datum;
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION odchod_kde(UUID, DATE, TIME)                FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION odchod_prijemci(UUID, DATE, TIME[])         FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION odchod_druzina_odhlasit(UUID, DATE)         FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION odchod_druzina_obnovit(UUID, DATE, JSONB)   FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION odchod_prijemci(UUID, DATE, TIME[]) TO service_role;

-- -----------------------------------------------------------------------------
-- 5. RPC výjimky
-- -----------------------------------------------------------------------------

-- Zadání / změna výjimky. Rodič dítěte (zdroj portal) nebo zaměstnanec s přístupem
-- ke kartě žáka (zdroj telefon/osobne/email — D8, rovnou převzato tím, kdo zadal).
-- Lze až do času odchodu (D4); existující výjimku na týž den nahradí.
CREATE OR REPLACE FUNCTION odchod_vyjimka_set(
  p_student_id   UUID,
  p_datum        DATE,
  p_cas          TIME,
  p_zpusob       TEXT,
  p_osoba_id     UUID DEFAULT NULL,
  p_jina_jmeno   TEXT DEFAULT NULL,
  p_jina_telefon TEXT DEFAULT NULL,
  p_jina_vztah   TEXT DEFAULT NULL,
  p_poznamka     TEXT DEFAULT NULL,
  p_zdroj        TEXT DEFAULT 'portal'
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_je_zz    BOOLEAN := guardian_can_access_student(p_student_id);
  v_staff    UUID := current_staff_id();
  v_je_staff BOOLEAN := v_staff IS NOT NULL AND can_read_student_ext(p_student_id)
                        AND current_staff_role() IS DISTINCT FROM 'readonly';
  v_dnes     DATE := odchod_dnes();
  v_stara    odchod_vyjimka%ROWTYPE;
  v_snap     JSONB;
  v_id       UUID;
  v_puvodni_cas TIME;
  n          odchod_nastaveni%ROWTYPE;
  v_sd       BOOLEAN;
BEGIN
  IF p_zdroj = 'portal' THEN
    IF NOT v_je_zz THEN
      RAISE EXCEPTION 'odchod_vyjimka_set: k dítěti nemáte přístup';
    END IF;
  ELSIF p_zdroj IN ('telefon', 'osobne', 'email') THEN
    IF NOT v_je_staff THEN
      RAISE EXCEPTION 'odchod_vyjimka_set: zapsat změnu za rodiče může jen zaměstnanec školy';
    END IF;
  ELSE
    RAISE EXCEPTION 'odchod_vyjimka_set: neplatný zdroj';
  END IF;

  IF p_datum IS NULL OR p_cas IS NULL THEN
    RAISE EXCEPTION 'odchod_vyjimka_set: zadejte den a čas odchodu';
  END IF;
  IF p_datum < v_dnes OR (p_datum = v_dnes AND p_cas <= odchod_ted_cas()) THEN
    RAISE EXCEPTION 'odchod_vyjimka_set: čas odchodu už minul — zavolejte prosím do školy';
  END IF;
  IF p_datum > v_dnes + 60 THEN
    RAISE EXCEPTION 'odchod_vyjimka_set: změnu lze zadat nejvýš 60 dní dopředu';
  END IF;
  IF NOT druzina_is_school_day(p_datum) THEN
    RAISE EXCEPTION 'odchod_vyjimka_set: % není školní den', to_char(p_datum, 'DD. MM. YYYY');
  END IF;

  IF p_zpusob NOT IN ('zz', 'osoba', 'jina_osoba', 'samo') THEN
    RAISE EXCEPTION 'odchod_vyjimka_set: neplatný způsob odchodu';
  END IF;
  IF p_zpusob = 'osoba' THEN
    IF p_osoba_id IS NULL OR NOT EXISTS (
      SELECT 1 FROM poverena_osoba po JOIN poverena_osoba_zak z ON z.osoba_id = po.id
       WHERE po.id = p_osoba_id AND po.zruseno_at IS NULL AND z.student_id = p_student_id
    ) THEN
      RAISE EXCEPTION 'odchod_vyjimka_set: vyberte osobu ze seznamu pověřených';
    END IF;
  END IF;
  IF p_zpusob = 'jina_osoba'
     AND (btrim(coalesce(p_jina_jmeno, '')) = '' OR btrim(coalesce(p_jina_telefon, '')) = '') THEN
    RAISE EXCEPTION 'odchod_vyjimka_set: u jiné osoby vyplňte jméno i telefon';
  END IF;

  -- Původní (nahrazovaná) výjimka: převezme se snapshot ŠD, aby obnova vracela skutečný původní stav.
  SELECT * INTO v_stara FROM odchod_vyjimka
   WHERE student_id = p_student_id AND datum = p_datum AND zruseno_at IS NULL
   FOR UPDATE;
  IF v_stara.id IS NOT NULL THEN
    UPDATE odchod_vyjimka SET zruseno_at = now() WHERE id = v_stara.id;
    v_snap := v_stara.druzina_puvodni;
  END IF;

  -- D14: odchod před začátkem ŠD u dítěte přihlášeného na ten den → odhlásit.
  SELECT * INTO n FROM odchod_nastaveni WHERE id = 1;
  IF v_snap IS NOT NULL THEN
    -- Předchozí výjimka už ŠD měnila; rozhodnout znovu od původního stavu.
    PERFORM odchod_druzina_obnovit(p_student_id, p_datum, v_snap);
    v_snap := NULL;
  END IF;
  SELECT s.ocekavano INTO v_sd FROM druzina_den_stav(p_student_id, p_datum) s;
  IF coalesce(v_sd, false) AND p_cas < n.druzina_od THEN
    v_snap := odchod_druzina_odhlasit(p_student_id, p_datum);
  END IF;

  INSERT INTO odchod_vyjimka (
    student_id, datum, cas, zpusob, osoba_id, jina_jmeno, jina_telefon, jina_vztah, poznamka,
    zdroj, zadal_guardian_id, zadal_staff_id, prevzal_staff_id, prevzato_at, prevzato_kanal,
    druzina_puvodni
  ) VALUES (
    p_student_id, p_datum, p_cas, p_zpusob,
    CASE WHEN p_zpusob = 'osoba' THEN p_osoba_id END,
    CASE WHEN p_zpusob = 'jina_osoba' THEN btrim(p_jina_jmeno) END,
    CASE WHEN p_zpusob = 'jina_osoba' THEN btrim(p_jina_telefon) END,
    CASE WHEN p_zpusob = 'jina_osoba' THEN nullif(btrim(coalesce(p_jina_vztah, '')), '') END,
    nullif(btrim(coalesce(p_poznamka, '')), ''),
    p_zdroj,
    CASE WHEN p_zdroj = 'portal' THEN current_guardian_id() END,
    CASE WHEN p_zdroj <> 'portal' THEN v_staff END,
    CASE WHEN p_zdroj <> 'portal' THEN v_staff END,
    CASE WHEN p_zdroj <> 'portal' THEN now() END,
    CASE WHEN p_zdroj <> 'portal' THEN 'is' END,
    v_snap
  )
  RETURNING id INTO v_id;

  IF v_stara.id IS NOT NULL THEN
    UPDATE odchod_vyjimka SET nahrazeno_id = v_id WHERE id = v_stara.id;
  END IF;

  RETURN v_id;
END;
$$;

REVOKE ALL     ON FUNCTION odchod_vyjimka_set(UUID, DATE, TIME, TEXT, UUID, TEXT, TEXT, TEXT, TEXT, TEXT) FROM PUBLIC, anon;
GRANT  EXECUTE ON FUNCTION odchod_vyjimka_set(UUID, DATE, TIME, TEXT, UUID, TEXT, TEXT, TEXT, TEXT, TEXT) TO authenticated;

-- Zrušení výjimky (rodič nebo personál) do času odchodu; vrátí stav ŠD.
CREATE OR REPLACE FUNCTION odchod_vyjimka_zrusit(p_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v odchod_vyjimka%ROWTYPE;
BEGIN
  SELECT * INTO v FROM odchod_vyjimka WHERE id = p_id AND zruseno_at IS NULL FOR UPDATE;
  IF v.id IS NULL
     OR NOT (guardian_can_access_student(v.student_id)
             OR (current_staff_id() IS NOT NULL AND can_read_student_ext(v.student_id)
                 AND current_staff_role() IS DISTINCT FROM 'readonly')) THEN
    RAISE EXCEPTION 'odchod_vyjimka_zrusit: změna nenalezena nebo k ní nemáte přístup';
  END IF;
  IF v.datum < odchod_dnes() OR (v.datum = odchod_dnes() AND v.cas <= odchod_ted_cas()) THEN
    RAISE EXCEPTION 'odchod_vyjimka_zrusit: čas odchodu už minul — zavolejte prosím do školy';
  END IF;

  UPDATE odchod_vyjimka SET zruseno_at = now() WHERE id = p_id;
  PERFORM odchod_druzina_obnovit(v.student_id, v.datum, v.druzina_puvodni);
END;
$$;

REVOKE ALL     ON FUNCTION odchod_vyjimka_zrusit(UUID) FROM PUBLIC, anon;
GRANT  EXECUTE ON FUNCTION odchod_vyjimka_zrusit(UUID) TO authenticated;

-- Převzetí výjimky zaměstnancem v IS (Discord převzetí řeší service role přímo).
-- Vrací true, pokud převzal tento volající; false, pokud už ji převzal někdo jiný.
CREATE OR REPLACE FUNCTION odchod_vyjimka_prevzit(p_id UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_staff UUID := current_staff_id();
  v       odchod_vyjimka%ROWTYPE;
BEGIN
  SELECT * INTO v FROM odchod_vyjimka WHERE id = p_id AND zruseno_at IS NULL;
  IF v.id IS NULL OR v_staff IS NULL OR NOT can_read_student_ext(v.student_id)
     OR current_staff_role() IS NOT DISTINCT FROM 'readonly' THEN
    RAISE EXCEPTION 'odchod_vyjimka_prevzit: změna nenalezena nebo k ní nemáte přístup';
  END IF;
  UPDATE odchod_vyjimka
     SET prevzal_staff_id = v_staff, prevzato_at = now(), prevzato_kanal = 'is'
   WHERE id = p_id AND prevzato_at IS NULL;
  RETURN FOUND;
END;
$$;

REVOKE ALL     ON FUNCTION odchod_vyjimka_prevzit(UUID) FROM PUBLIC, anon;
GRANT  EXECUTE ON FUNCTION odchod_vyjimka_prevzit(UUID) TO authenticated;

-- -----------------------------------------------------------------------------
-- 6. odchod_efektivni — nově s výjimkou (výjimka přebíjí trvalé pověření)
-- -----------------------------------------------------------------------------

DROP FUNCTION IF EXISTS odchod_efektivni(UUID[], DATE);

CREATE FUNCTION odchod_efektivni(p_student_ids UUID[], p_datum DATE)
RETURNS TABLE (
  student_id    UUID,
  cas           TIME,
  zpusob        TEXT,
  osoba_id      UUID,
  osoba_jmeno   TEXT,
  osoba_telefon TEXT,
  jina_jmeno    TEXT,
  jina_telefon  TEXT,
  jina_vztah    TEXT,
  zdroj         TEXT,
  povereni_id   UUID,
  vyjimka_id    UUID,
  prevzato_at   TIMESTAMPTZ,
  prevzal_jmeno TEXT
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  WITH povolene AS (
    SELECT s AS student_id FROM unnest(p_student_ids) s
     WHERE can_read_student_ext(s) OR guardian_can_access_student(s)
  ),
  verze AS (
    SELECT DISTINCT ON (p.student_id) p.id, p.student_id
      FROM odchod_povereni p
      JOIN povolene pv ON pv.student_id = p.student_id
     WHERE p.platne_od <= p_datum
       AND (p.nahrazeno_at IS NULL OR (p.nahrazeno_at AT TIME ZONE 'Europe/Prague')::date > p_datum)
     ORDER BY p.student_id, p.created_at DESC
  ),
  vyj AS (
    SELECT v.* FROM odchod_vyjimka v
      JOIN povolene pv ON pv.student_id = v.student_id
     WHERE v.datum = p_datum AND v.zruseno_at IS NULL
  )
  SELECT v.student_id, v.cas, v.zpusob,
         po.id, po.jmeno, po.telefon,
         v.jina_jmeno, v.jina_telefon, v.jina_vztah,
         'vyjimka'::TEXT, NULL::UUID, v.id, v.prevzato_at,
         CASE WHEN s.id IS NULL THEN NULL ELSE btrim(s.first_name || ' ' || s.last_name) END
    FROM vyj v
    LEFT JOIN poverena_osoba po ON po.id = v.osoba_id
    LEFT JOIN staff s ON s.id = v.prevzal_staff_id
  UNION ALL
  SELECT ve.student_id, r.cas, r.zpusob,
         po.id, po.jmeno, po.telefon,
         NULL, NULL, NULL,
         'trvale'::TEXT, ve.id, NULL::UUID, NULL::TIMESTAMPTZ, NULL::TEXT
    FROM verze ve
    JOIN odchod_pravidlo r ON r.povereni_id = ve.id
                          AND r.den_v_tydnu = extract(isodow FROM p_datum)::SMALLINT
    LEFT JOIN poverena_osoba po ON po.id = r.osoba_id AND po.zruseno_at IS NULL
   WHERE NOT EXISTS (SELECT 1 FROM vyj WHERE vyj.student_id = ve.student_id);
$$;

REVOKE ALL     ON FUNCTION odchod_efektivni(UUID[], DATE) FROM PUBLIC, anon;
GRANT  EXECUTE ON FUNCTION odchod_efektivni(UUID[], DATE) TO authenticated, service_role;

-- -----------------------------------------------------------------------------
-- 7. odchod_portal — navíc aktivní výjimky od dneška dál (+ stav převzetí)
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION odchod_portal()
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_guardian UUID := current_guardian_id();
  v_deti     JSONB;
  v_osoby    JSONB;
  v_nast     JSONB;
BEGIN
  IF v_guardian IS NULL THEN
    RAISE EXCEPTION 'odchod_portal: přihlášený uživatel není zákonný zástupce';
  END IF;

  WITH deti AS (
    SELECT s.id, s.first_name, s.last_name
      FROM student_guardian_links sgl
      JOIN students s ON s.id = sgl.student_id
     WHERE sgl.guardian_id = v_guardian
       AND sgl.platnost_do IS NULL
       AND guardian_can_access_student(s.id)
  )
  SELECT coalesce(jsonb_agg(jsonb_build_object(
           'student_id', d.id,
           'first_name', d.first_name,
           'last_name',  d.last_name,
           'povereni', (
             SELECT jsonb_build_object(
                      'id',         p.id,
                      'platne_od',  p.platne_od,
                      'created_at', p.created_at,
                      'zdroj',      p.zdroj,
                      'potvrdil',   CASE WHEN g.id IS NULL THEN NULL
                                         ELSE btrim(coalesce(g.first_name, '') || ' ' || coalesce(g.last_name, '')) END,
                      'pravidla', coalesce((
                        SELECT jsonb_agg(jsonb_build_object(
                                 'den',      r.den_v_tydnu,
                                 'cas',      to_char(r.cas, 'HH24:MI'),
                                 'zpusob',   r.zpusob,
                                 'osoba_id', CASE WHEN po.zruseno_at IS NULL THEN r.osoba_id END
                               ) ORDER BY r.den_v_tydnu)
                          FROM odchod_pravidlo r
                          LEFT JOIN poverena_osoba po ON po.id = r.osoba_id
                         WHERE r.povereni_id = p.id
                      ), '[]'::jsonb)
                    )
               FROM odchod_povereni p
               LEFT JOIN guardians g ON g.id = p.potvrdil_guardian_id
              WHERE p.student_id = d.id AND p.nahrazeno_at IS NULL
           ),
           'vyjimky', coalesce((
             SELECT jsonb_agg(jsonb_build_object(
                      'id',           v.id,
                      'datum',        v.datum,
                      'cas',          to_char(v.cas, 'HH24:MI'),
                      'zpusob',       v.zpusob,
                      'osoba_id',     v.osoba_id,
                      'jina_jmeno',   v.jina_jmeno,
                      'jina_telefon', v.jina_telefon,
                      'jina_vztah',   v.jina_vztah,
                      'poznamka',     v.poznamka,
                      'zdroj',        v.zdroj,
                      'created_at',   v.created_at,
                      'prevzato_at',  v.prevzato_at,
                      'prevzal',      CASE WHEN s.id IS NULL THEN NULL
                                           ELSE btrim(s.first_name || ' ' || left(s.last_name, 1) || '.') END,
                      'eskalovano_at', v.eskalovano_at,
                      'druzina_odhlaseno', v.druzina_puvodni IS NOT NULL
                    ) ORDER BY v.datum, v.cas)
               FROM odchod_vyjimka v
               LEFT JOIN staff s ON s.id = v.prevzal_staff_id
              WHERE v.student_id = d.id
                AND v.zruseno_at IS NULL
                AND v.datum >= odchod_dnes()
           ), '[]'::jsonb)
         ) ORDER BY d.last_name, d.first_name), '[]'::jsonb)
    INTO v_deti
    FROM deti d;

  SELECT coalesce(jsonb_agg(jsonb_build_object(
           'id',      o.id,
           'jmeno',   o.jmeno,
           'telefon', o.telefon,
           'vztah',   o.vztah,
           'deti',    o.deti
         ) ORDER BY o.jmeno), '[]'::jsonb)
    INTO v_osoby
    FROM (
      SELECT po.id, po.jmeno, po.telefon, po.vztah,
             jsonb_agg(z.student_id ORDER BY z.student_id) AS deti
        FROM poverena_osoba po
        JOIN poverena_osoba_zak z ON z.osoba_id = po.id
       WHERE po.zruseno_at IS NULL
         AND guardian_can_access_student(z.student_id)
       GROUP BY po.id
    ) o;

  SELECT jsonb_build_object(
           'dnes',         odchod_dnes(),
           'ted',          to_char(odchod_ted_cas(), 'HH24:MI'),
           'druzina_od',   to_char(n.druzina_od, 'HH24:MI'),
           'eskalace_min', n.eskalace_min
         )
    INTO v_nast
    FROM odchod_nastaveni n WHERE n.id = 1;

  RETURN jsonb_build_object('deti', v_deti, 'osoby', v_osoby, 'nastaveni', v_nast);
END;
$$;

REVOKE ALL     ON FUNCTION odchod_portal() FROM PUBLIC, anon;
GRANT  EXECUTE ON FUNCTION odchod_portal() TO authenticated;

COMMIT;

-- =============================================================================
-- Kontrola po spuštění (jen čtení)
-- =============================================================================
-- SELECT * FROM odchod_nastaveni;   -- 1 řádek; ověřte okna oběda a ŠD a doplňte obed_staff_ids:
-- UPDATE odchod_nastaveni SET obed_staff_ids = ARRAY['<staff_id asistentky>','<staff_id vychovatelky>']::uuid[] WHERE id = 1;
-- SELECT * FROM odchod_prijemci('<student_id>', CURRENT_DATE, ARRAY['12:00','15:30']::time[]);

-- =============================================================================
-- KONEC MIGRACE 193
-- =============================================================================
