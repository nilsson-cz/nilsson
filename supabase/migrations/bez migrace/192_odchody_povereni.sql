-- =============================================================================
-- Migrace 192 — Odchody ze školy F1: trvalé pověření + pověřené osoby rodiny
-- Datum: 2026-12-06
-- PRD: Nilsson_documentation/daily_notes/PRD-odchody-ze-skoly-2026-12-06.md
--
-- Závislosti:
--   056/057 druzina_enrollments.odchod_*, druzina_vyzvedavajici
--   099     druzina_dochazka.vyzvedavajici_id (kdo dítě reálně vyzvedl)
--   105     can_read_student_ext (personál + vychovatel čte kartu žáka)
--   126     guardian_can_access_student
--   166     druzina_vyzvedavajici.zruseno_at
--
-- Co dělá:
--   1. poverena_osoba + poverena_osoba_zak — osoby oprávněné dítě vyzvedávat,
--      na úrovni RODINY (jedna osoba → více sourozenců). Nahrazuje
--      druzina_vyzvedavajici (ta zůstává jako legacy, plní ji staré toky).
--   2. odchod_povereni (verze) + odchod_pravidlo (den v týdnu → čas + způsob).
--      Verze se nepřepisují: uložení = nová verze, stará dostane nahrazeno_at.
--      Rozhodnutí F1: pověření NENÍ vázané na školní rok — platí, dokud ho
--      rodič nezmění (rok co rok se jen připomene kontrola).
--   3. Most ze starých toků: triggery na druzina_vyzvedavajici (INSERT) a
--      druzina_enrollments (INSERT) — schválení přihlášky (RPC 077) i ruční
--      přihlášení ředitelem dál fungují beze změny a plní nový model.
--   4. Převod dat: osoby (stejné ID jako v druzina_vyzvedavajici, duplicity
--      mezi sourozenci sloučené) + pověření z aktivních zápisů družiny.
--      druzina_dochazka.vyzvedavajici_id se přepojí FK na poverena_osoba.
--   5. RPC: odchod_portal, odchod_povereni_ulozit, odchod_osoba_ulozit,
--      odchod_osoba_odebrat, odchod_efektivni.
--
-- Bezpečnost: zápis jen přes SECURITY DEFINER RPC (rodič / ředitel), přímé
--   INSERT/UPDATE politiky nejsou. Čtení personálu přes RLS
--   (can_read_student_ext). Žádný EXECUTE pro anon.
--
-- Spouštět ručně v Supabase SQL editoru (celý soubor najednou — je v transakci),
-- pak `npm run db:types`. Kontrolní SELECTy jsou na konci (mimo transakci).
-- =============================================================================

BEGIN;

-- -----------------------------------------------------------------------------
-- 1. Pověřené osoby (rodinná úroveň)
-- -----------------------------------------------------------------------------

CREATE TABLE poverena_osoba (
  id                  UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  jmeno               TEXT        NOT NULL CHECK (btrim(jmeno) <> ''),
  telefon             TEXT        NOT NULL CHECK (btrim(telefon) <> ''),
  vztah               TEXT,
  zalozil_guardian_id UUID        REFERENCES guardians(id) ON DELETE SET NULL,
  zalozil_staff_id    UUID        REFERENCES staff(id)     ON DELETE SET NULL,
  zruseno_at          TIMESTAMPTZ,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

COMMENT ON TABLE poverena_osoba IS
  'Osoba oprávněná vyzvedávat dítě (kromě ZZ). Rodinná úroveň — k dětem přes poverena_osoba_zak. Měkké odebrání (zruseno_at) kvůli historii druzina_dochazka.vyzvedavajici_id. Migrace 192.';

CREATE TABLE poverena_osoba_zak (
  osoba_id   UUID        NOT NULL REFERENCES poverena_osoba(id) ON DELETE CASCADE,
  student_id UUID        NOT NULL REFERENCES students(id)       ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (osoba_id, student_id)
);

CREATE INDEX idx_poverena_osoba_zak_student ON poverena_osoba_zak (student_id);

-- -----------------------------------------------------------------------------
-- 2. Trvalé pověření (verze) + pravidla po dnech v týdnu
-- -----------------------------------------------------------------------------

CREATE TABLE odchod_povereni (
  id                   UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id           UUID        NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  platne_od            DATE        NOT NULL,
  nahrazeno_at         TIMESTAMPTZ,
  potvrdil_guardian_id UUID        REFERENCES guardians(id) ON DELETE SET NULL,
  zadal_staff_id       UUID        REFERENCES staff(id)     ON DELETE SET NULL,
  zdroj                TEXT        NOT NULL
                       CHECK (zdroj IN ('portal', 'prihlaska_druzina', 'staff', 'migrace')),
  created_at           TIMESTAMPTZ NOT NULL DEFAULT now()
);

COMMENT ON TABLE odchod_povereni IS
  'Verze trvalého nastavení odchodu žáka (písemné sdělení ZZ o způsobu odchodu). Aktivní = nahrazeno_at IS NULL, nejvýš jedna na žáka. Migrace 192.';

CREATE UNIQUE INDEX ux_odchod_povereni_aktivni
  ON odchod_povereni (student_id) WHERE nahrazeno_at IS NULL;
CREATE INDEX idx_odchod_povereni_student ON odchod_povereni (student_id, created_at DESC);

CREATE TABLE odchod_pravidlo (
  povereni_id UUID     NOT NULL REFERENCES odchod_povereni(id) ON DELETE CASCADE,
  den_v_tydnu SMALLINT NOT NULL CHECK (den_v_tydnu BETWEEN 1 AND 5),
  cas         TIME     NOT NULL,
  zpusob      TEXT     NOT NULL CHECK (zpusob IN ('zz', 'osoba', 'samo')),
  osoba_id    UUID     REFERENCES poverena_osoba(id) ON DELETE SET NULL,
  PRIMARY KEY (povereni_id, den_v_tydnu),
  CONSTRAINT chk_odchod_pravidlo_osoba CHECK (osoba_id IS NULL OR zpusob = 'osoba')
);

COMMENT ON TABLE odchod_pravidlo IS
  'Den v týdnu (1 = po … 5 = pá) → čas odchodu + způsob. zpusob=osoba a osoba_id NULL = kdokoli z pověřených osob. Chybějící den = nezadáno. Migrace 192.';

-- -----------------------------------------------------------------------------
-- 3. RLS — čte personál s přístupem ke kartě žáka; zápis jen přes RPC
-- -----------------------------------------------------------------------------

ALTER TABLE poverena_osoba      ENABLE ROW LEVEL SECURITY;
ALTER TABLE poverena_osoba      FORCE  ROW LEVEL SECURITY;
ALTER TABLE poverena_osoba_zak  ENABLE ROW LEVEL SECURITY;
ALTER TABLE poverena_osoba_zak  FORCE  ROW LEVEL SECURITY;
ALTER TABLE odchod_povereni     ENABLE ROW LEVEL SECURITY;
ALTER TABLE odchod_povereni     FORCE  ROW LEVEL SECURITY;
ALTER TABLE odchod_pravidlo     ENABLE ROW LEVEL SECURITY;
ALTER TABLE odchod_pravidlo     FORCE  ROW LEVEL SECURITY;

CREATE POLICY "poverena_osoba_zak_select_staff" ON poverena_osoba_zak
  FOR SELECT USING (can_read_student_ext(student_id));

CREATE POLICY "poverena_osoba_select_staff" ON poverena_osoba
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM poverena_osoba_zak z
       WHERE z.osoba_id = poverena_osoba.id
         AND can_read_student_ext(z.student_id)
    )
  );

CREATE POLICY "odchod_povereni_select_staff" ON odchod_povereni
  FOR SELECT USING (can_read_student_ext(student_id));

CREATE POLICY "odchod_pravidlo_select_staff" ON odchod_pravidlo
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM odchod_povereni p
       WHERE p.id = odchod_pravidlo.povereni_id
         AND can_read_student_ext(p.student_id)
    )
  );

-- -----------------------------------------------------------------------------
-- 4. Pomocné funkce (interní, bez EXECUTE pro klienty)
-- -----------------------------------------------------------------------------

-- Dnešní datum v Praze (Supabase běží v UTC).
CREATE OR REPLACE FUNCTION odchod_dnes()
RETURNS DATE
LANGUAGE sql STABLE
SET search_path = public
AS $$
  SELECT (now() AT TIME ZONE 'Europe/Prague')::date;
$$;

-- Normalizace telefonu pro porovnání duplicit (jen číslice, bez předvolby 420).
CREATE OR REPLACE FUNCTION odchod_tel_klic(p_tel TEXT)
RETURNS TEXT
LANGUAGE sql IMMUTABLE
SET search_path = public
AS $$
  SELECT regexp_replace(regexp_replace(coalesce(p_tel, ''), '\D', '', 'g'), '^(00)?420', '');
$$;

-- Převezme jednu osobu z druzina_vyzvedavajici do poverena_osoba.
-- Aktivní duplicitu u sourozence (sdílený aktivní ZZ, stejné jméno + telefon)
-- sloučí: dítě se jen připojí k existující osobě a historie docházky se přepojí.
-- Jinak založí osobu se STEJNÝM ID (druzina_dochazka.vyzvedavajici_id platí dál).
CREATE OR REPLACE FUNCTION odchod_osoba_z_druziny(p_dv_id UUID)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_dv         druzina_vyzvedavajici%ROWTYPE;
  v_student_id UUID;
  v_cil        UUID;
BEGIN
  SELECT * INTO v_dv FROM druzina_vyzvedavajici WHERE id = p_dv_id;
  IF v_dv.id IS NULL THEN
    RETURN NULL;
  END IF;

  SELECT student_id INTO v_student_id FROM druzina_enrollments WHERE id = v_dv.enrollment_id;
  IF v_student_id IS NULL THEN
    RETURN NULL;
  END IF;

  -- Už převedeno (např. opakované spuštění)?
  IF EXISTS (SELECT 1 FROM poverena_osoba WHERE id = v_dv.id) THEN
    INSERT INTO poverena_osoba_zak (osoba_id, student_id)
    VALUES (v_dv.id, v_student_id) ON CONFLICT DO NOTHING;
    RETURN v_dv.id;
  END IF;

  IF v_dv.zruseno_at IS NULL THEN
    SELECT po.id INTO v_cil
      FROM poverena_osoba po
      JOIN poverena_osoba_zak z ON z.osoba_id = po.id
     WHERE po.zruseno_at IS NULL
       AND lower(btrim(po.jmeno)) = lower(btrim(v_dv.jmeno))
       AND odchod_tel_klic(po.telefon) = odchod_tel_klic(v_dv.telefon)
       AND (
         z.student_id = v_student_id
         OR EXISTS (
           SELECT 1
             FROM student_guardian_links a
             JOIN student_guardian_links b ON b.guardian_id = a.guardian_id
            WHERE a.student_id = v_student_id AND a.platnost_do IS NULL
              AND b.student_id = z.student_id AND b.platnost_do IS NULL
         )
       )
     ORDER BY po.created_at
     LIMIT 1;
  END IF;

  IF v_cil IS NOT NULL THEN
    INSERT INTO poverena_osoba_zak (osoba_id, student_id)
    VALUES (v_cil, v_student_id) ON CONFLICT DO NOTHING;
    -- Historie docházky ukazovala na duplicitní řádek → přepojit na sloučenou osobu.
    UPDATE druzina_dochazka SET vyzvedavajici_id = v_cil WHERE vyzvedavajici_id = v_dv.id;
    RETURN v_cil;
  END IF;

  INSERT INTO poverena_osoba (id, jmeno, telefon, zruseno_at, created_at)
  VALUES (v_dv.id, btrim(v_dv.jmeno), btrim(v_dv.telefon), v_dv.zruseno_at, v_dv.created_at);
  INSERT INTO poverena_osoba_zak (osoba_id, student_id) VALUES (v_dv.id, v_student_id);
  RETURN v_dv.id;
END;
$$;

-- Založí pověření z konfigurace zápisu do družiny, pokud žák žádné aktivní nemá
-- (nastavení rodiče v portálu má vždy přednost). Dny = dny docházky do ŠD
-- (prázdné → po–pá); odchod_sam → samo v odchod_sam_cas, doprovod → osoba
-- (kdokoli ze seznamu), jinak ZZ; čas bez „samo" = 16:00 (konec provozu ŠD).
CREATE OR REPLACE FUNCTION odchod_povereni_ze_zapisu(p_enrollment_id UUID, p_zdroj TEXT)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_e      druzina_enrollments%ROWTYPE;
  v_id     UUID;
  v_zpusob TEXT;
  v_cas    TIME;
  v_dny    SMALLINT[];
BEGIN
  SELECT * INTO v_e FROM druzina_enrollments WHERE id = p_enrollment_id;
  IF v_e.id IS NULL THEN
    RETURN NULL;
  END IF;

  IF EXISTS (SELECT 1 FROM odchod_povereni WHERE student_id = v_e.student_id AND nahrazeno_at IS NULL) THEN
    RETURN NULL;
  END IF;

  v_zpusob := CASE
    WHEN v_e.odchod_sam      THEN 'samo'
    WHEN v_e.odchod_doprovod THEN 'osoba'
    ELSE 'zz'
  END;
  v_cas := CASE WHEN v_e.odchod_sam AND v_e.odchod_sam_cas IS NOT NULL
                THEN v_e.odchod_sam_cas ELSE time '16:00' END;

  SELECT coalesce(array_agg(DISTINCT CASE d WHEN 'po' THEN 1 WHEN 'ut' THEN 2 WHEN 'st' THEN 3
                                            WHEN 'ct' THEN 4 WHEN 'pa' THEN 5 END), '{}')
    INTO v_dny
    FROM unnest(v_e.dny_dochazky) d;
  IF array_length(v_dny, 1) IS NULL THEN
    v_dny := ARRAY[1, 2, 3, 4, 5]::SMALLINT[];
  END IF;

  INSERT INTO odchod_povereni (student_id, platne_od, zdroj)
  VALUES (v_e.student_id, LEAST(v_e.date_from, odchod_dnes()), p_zdroj)
  RETURNING id INTO v_id;

  INSERT INTO odchod_pravidlo (povereni_id, den_v_tydnu, cas, zpusob)
  SELECT v_id, d, v_cas, v_zpusob FROM unnest(v_dny) d;

  RETURN v_id;
END;
$$;

REVOKE ALL ON FUNCTION odchod_osoba_z_druziny(UUID)            FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION odchod_povereni_ze_zapisu(UUID, TEXT)   FROM PUBLIC, anon, authenticated;

-- -----------------------------------------------------------------------------
-- 5. Převod dat
-- -----------------------------------------------------------------------------

-- 5a. Osoby — všechny řádky (i odebrané a z ukončených zápisů), kvůli historii docházky.
DO $$
DECLARE r RECORD;
BEGIN
  FOR r IN SELECT id FROM druzina_vyzvedavajici ORDER BY created_at, id LOOP
    PERFORM odchod_osoba_z_druziny(r.id);
  END LOOP;
END $$;

-- 5b. Docházka: FK z druzina_vyzvedavajici → poverena_osoba (ID se zachovala).
ALTER TABLE druzina_dochazka DROP CONSTRAINT IF EXISTS druzina_dochazka_vyzvedavajici_id_fkey;
ALTER TABLE druzina_dochazka
  ADD CONSTRAINT druzina_dochazka_vyzvedavajici_id_fkey
  FOREIGN KEY (vyzvedavajici_id) REFERENCES poverena_osoba(id) ON DELETE SET NULL;

COMMENT ON COLUMN druzina_dochazka.vyzvedavajici_id IS
  'FK na poverena_osoba (od migrace 192; dříve druzina_vyzvedavajici — ID zachována). NULL u doprovodu = jiná osoba ověřená telefonem (poznámka povinná).';

-- 5c. Pověření z aktivních zápisů (nejnovější zápis žáka vyhrává).
DO $$
DECLARE r RECORD;
BEGIN
  FOR r IN
    SELECT DISTINCT ON (student_id) id
      FROM druzina_enrollments
     WHERE date_to IS NULL OR date_to >= odchod_dnes()
     ORDER BY student_id, date_from DESC
  LOOP
    PERFORM odchod_povereni_ze_zapisu(r.id, 'migrace');
  END LOOP;
END $$;

-- -----------------------------------------------------------------------------
-- 6. Most ze starých toků (schválení přihlášky, ruční přihlášení ředitelem)
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION trg_odchod_z_druzina_vyzvedavajici()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  PERFORM odchod_osoba_z_druziny(NEW.id);
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_druzina_vyzvedavajici_odchod
  AFTER INSERT ON druzina_vyzvedavajici
  FOR EACH ROW EXECUTE FUNCTION trg_odchod_z_druzina_vyzvedavajici();

CREATE OR REPLACE FUNCTION trg_odchod_z_druzina_enrollments()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  PERFORM odchod_povereni_ze_zapisu(NEW.id, 'prihlaska_druzina');
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_druzina_enrollments_odchod
  AFTER INSERT ON druzina_enrollments
  FOR EACH ROW EXECUTE FUNCTION trg_odchod_z_druzina_enrollments();

REVOKE ALL ON FUNCTION trg_odchod_z_druzina_vyzvedavajici() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION trg_odchod_z_druzina_enrollments()   FROM PUBLIC, anon, authenticated;

-- -----------------------------------------------------------------------------
-- 7. RPC pro portál a personál
-- -----------------------------------------------------------------------------

-- 7a. Data portálu: děti přihlášeného rodiče + jejich aktivní pověření + osoby.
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
           )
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

  RETURN jsonb_build_object('deti', v_deti, 'osoby', v_osoby);
END;
$$;

REVOKE ALL     ON FUNCTION odchod_portal() FROM PUBLIC, anon;
GRANT  EXECUTE ON FUNCTION odchod_portal() TO authenticated;

-- 7b. Uložení trvalého pověření = nová verze.
--     p_pravidla: [{ "den": 1..5, "cas": "HH:MM", "zpusob": "zz|osoba|samo", "osoba_id": uuid|null }]
--     Volá rodič dítěte (zdroj portal) nebo ředitel (zdroj staff).
CREATE OR REPLACE FUNCTION odchod_povereni_ulozit(p_student_id UUID, p_pravidla JSONB)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_guardian UUID := current_guardian_id();
  v_staff    UUID := current_staff_id();
  v_je_zz    BOOLEAN := guardian_can_access_student(p_student_id);
  v_je_red   BOOLEAN := is_director();
  v_id       UUID;
  v_r        JSONB;
  v_den      INT;
  v_cas      TIME;
  v_zpusob   TEXT;
  v_osoba    UUID;
  v_dny      INT[] := '{}';
BEGIN
  IF NOT v_je_zz AND NOT v_je_red THEN
    RAISE EXCEPTION 'odchod_povereni_ulozit: k žákovi nemáte přístup';
  END IF;

  IF jsonb_typeof(p_pravidla) <> 'array' OR jsonb_array_length(p_pravidla) = 0 THEN
    RAISE EXCEPTION 'odchod_povereni_ulozit: vyplňte odchod aspoň pro jeden den';
  END IF;

  -- Validace všech řádků před zápisem.
  FOR v_r IN SELECT * FROM jsonb_array_elements(p_pravidla) LOOP
    v_den    := (v_r->>'den')::INT;
    v_cas    := (v_r->>'cas')::TIME;
    v_zpusob := v_r->>'zpusob';
    v_osoba  := nullif(v_r->>'osoba_id', '')::UUID;

    IF v_den IS NULL OR v_den NOT BETWEEN 1 AND 5 THEN
      RAISE EXCEPTION 'odchod_povereni_ulozit: neplatný den %', v_r->>'den';
    END IF;
    IF v_den = ANY (v_dny) THEN
      RAISE EXCEPTION 'odchod_povereni_ulozit: den % je zadán dvakrát', v_den;
    END IF;
    v_dny := v_dny || v_den;
    IF v_cas IS NULL THEN
      RAISE EXCEPTION 'odchod_povereni_ulozit: chybí čas odchodu';
    END IF;
    IF v_zpusob IS NULL OR v_zpusob NOT IN ('zz', 'osoba', 'samo') THEN
      RAISE EXCEPTION 'odchod_povereni_ulozit: neplatný způsob odchodu';
    END IF;
    IF v_osoba IS NOT NULL THEN
      IF v_zpusob <> 'osoba' THEN
        RAISE EXCEPTION 'odchod_povereni_ulozit: osobu lze uvést jen u vyzvednutí pověřenou osobou';
      END IF;
      IF NOT EXISTS (
        SELECT 1 FROM poverena_osoba po
          JOIN poverena_osoba_zak z ON z.osoba_id = po.id
         WHERE po.id = v_osoba AND po.zruseno_at IS NULL AND z.student_id = p_student_id
      ) THEN
        RAISE EXCEPTION 'odchod_povereni_ulozit: vybraná osoba není u dítěte pověřená';
      END IF;
    END IF;
    IF v_zpusob = 'osoba' AND NOT EXISTS (
      SELECT 1 FROM poverena_osoba po
        JOIN poverena_osoba_zak z ON z.osoba_id = po.id
       WHERE po.zruseno_at IS NULL AND z.student_id = p_student_id
    ) THEN
      RAISE EXCEPTION 'odchod_povereni_ulozit: nejdřív přidejte pověřenou osobu';
    END IF;
  END LOOP;

  UPDATE odchod_povereni SET nahrazeno_at = now()
   WHERE student_id = p_student_id AND nahrazeno_at IS NULL;

  INSERT INTO odchod_povereni (student_id, platne_od, potvrdil_guardian_id, zadal_staff_id, zdroj)
  VALUES (
    p_student_id,
    odchod_dnes(),
    CASE WHEN v_je_zz THEN v_guardian END,
    CASE WHEN NOT v_je_zz THEN v_staff END,
    CASE WHEN v_je_zz THEN 'portal' ELSE 'staff' END
  )
  RETURNING id INTO v_id;

  INSERT INTO odchod_pravidlo (povereni_id, den_v_tydnu, cas, zpusob, osoba_id)
  SELECT v_id,
         (e->>'den')::SMALLINT,
         (e->>'cas')::TIME,
         e->>'zpusob',
         nullif(e->>'osoba_id', '')::UUID
    FROM jsonb_array_elements(p_pravidla) e;

  RETURN v_id;
END;
$$;

REVOKE ALL     ON FUNCTION odchod_povereni_ulozit(UUID, JSONB) FROM PUBLIC, anon;
GRANT  EXECUTE ON FUNCTION odchod_povereni_ulozit(UUID, JSONB) TO authenticated;

-- 7c. Přidání / úprava pověřené osoby a výběr dětí, kterých se týká.
--     Rodič mění vazby jen u svých dětí; vazby na děti jiné rodiny nechá být.
--     Jiné jméno = jiná osoba (stará se odebere, historie docházky zůstane).
CREATE OR REPLACE FUNCTION odchod_osoba_ulozit(
  p_jmeno       TEXT,
  p_telefon     TEXT,
  p_student_ids UUID[],
  p_vztah       TEXT DEFAULT NULL,
  p_id          UUID DEFAULT NULL   -- NULL = nová osoba
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_guardian  UUID := current_guardian_id();
  v_staff     UUID := current_staff_id();
  v_je_red    BOOLEAN := is_director();
  v_jmeno     TEXT := btrim(coalesce(p_jmeno, ''));
  v_telefon   TEXT := btrim(coalesce(p_telefon, ''));
  v_vztah     TEXT := nullif(btrim(coalesce(p_vztah, '')), '');
  v_old_jmeno TEXT;
  v_id        UUID;
  v_s         UUID;
BEGIN
  IF v_jmeno = '' OR v_telefon = '' THEN
    RAISE EXCEPTION 'odchod_osoba_ulozit: jméno i telefon jsou povinné';
  END IF;
  IF p_student_ids IS NULL OR array_length(p_student_ids, 1) IS NULL THEN
    RAISE EXCEPTION 'odchod_osoba_ulozit: vyberte aspoň jedno dítě';
  END IF;
  FOREACH v_s IN ARRAY p_student_ids LOOP
    IF NOT guardian_can_access_student(v_s) AND NOT v_je_red THEN
      RAISE EXCEPTION 'odchod_osoba_ulozit: k dítěti nemáte přístup';
    END IF;
  END LOOP;

  IF p_id IS NOT NULL THEN
    SELECT po.jmeno INTO v_old_jmeno
      FROM poverena_osoba po
     WHERE po.id = p_id
       AND po.zruseno_at IS NULL
       AND EXISTS (
         SELECT 1 FROM poverena_osoba_zak z
          WHERE z.osoba_id = po.id
            AND (guardian_can_access_student(z.student_id) OR v_je_red)
       )
     FOR UPDATE;

    IF v_old_jmeno IS NULL THEN
      RAISE EXCEPTION 'odchod_osoba_ulozit: osoba nenalezena';
    END IF;

    IF lower(v_old_jmeno) = lower(v_jmeno) THEN
      UPDATE poverena_osoba SET jmeno = v_jmeno, telefon = v_telefon, vztah = v_vztah WHERE id = p_id;
      v_id := p_id;
    ELSE
      UPDATE poverena_osoba SET zruseno_at = now() WHERE id = p_id;
    END IF;
  END IF;

  IF v_id IS NULL THEN
    INSERT INTO poverena_osoba (jmeno, telefon, vztah, zalozil_guardian_id, zalozil_staff_id)
    VALUES (v_jmeno, v_telefon, v_vztah, v_guardian, CASE WHEN v_guardian IS NULL THEN v_staff END)
    RETURNING id INTO v_id;
  END IF;

  -- Vazby: u dětí, ke kterým má volající přístup, nastavit přesně podle výběru.
  DELETE FROM poverena_osoba_zak z
   WHERE z.osoba_id = v_id
     AND NOT (z.student_id = ANY (p_student_ids))
     AND (guardian_can_access_student(z.student_id) OR v_je_red);

  INSERT INTO poverena_osoba_zak (osoba_id, student_id)
  SELECT v_id, s FROM unnest(p_student_ids) s
  ON CONFLICT DO NOTHING;

  RETURN v_id;
END;
$$;

REVOKE ALL     ON FUNCTION odchod_osoba_ulozit(TEXT, TEXT, UUID[], TEXT, UUID) FROM PUBLIC, anon;
GRANT  EXECUTE ON FUNCTION odchod_osoba_ulozit(TEXT, TEXT, UUID[], TEXT, UUID) TO authenticated;

-- 7d. Odebrání osoby: odpojí ji od dětí volajícího; bez dalších vazeb → měkce zrušena.
--     Pravidla, která na ni ukazují, dál platí jako „kdokoli z pověřených".
CREATE OR REPLACE FUNCTION odchod_osoba_odebrat(p_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_je_red BOOLEAN := is_director();
  v_pocet  INT;
BEGIN
  DELETE FROM poverena_osoba_zak z
   WHERE z.osoba_id = p_id
     AND (guardian_can_access_student(z.student_id) OR v_je_red);
  GET DIAGNOSTICS v_pocet = ROW_COUNT;

  IF v_pocet = 0 THEN
    RAISE EXCEPTION 'odchod_osoba_odebrat: osoba nenalezena nebo k ní nemáte přístup';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM poverena_osoba_zak WHERE osoba_id = p_id) THEN
    UPDATE poverena_osoba SET zruseno_at = now() WHERE id = p_id AND zruseno_at IS NULL;
  END IF;
END;
$$;

REVOKE ALL     ON FUNCTION odchod_osoba_odebrat(UUID) FROM PUBLIC, anon;
GRANT  EXECUTE ON FUNCTION odchod_osoba_odebrat(UUID) TO authenticated;

-- 7e. Efektivní odchod žáků pro daný den (F1: jen trvalé pověření; F2 přidá výjimky).
--     Verze platná k p_datum: platne_od <= datum a nenahrazená před koncem toho dne.
--     Vrací jen žáky, ke kterým má volající přístup; žák bez pravidla na ten den chybí
--     (= nezadáno). Odebraná osoba se nevrací (pravidlo = kdokoli z pověřených).
CREATE OR REPLACE FUNCTION odchod_efektivni(p_student_ids UUID[], p_datum DATE)
RETURNS TABLE (
  student_id    UUID,
  cas           TIME,
  zpusob        TEXT,
  osoba_id      UUID,
  osoba_jmeno   TEXT,
  osoba_telefon TEXT,
  zdroj         TEXT,
  povereni_id   UUID
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  WITH verze AS (
    SELECT DISTINCT ON (p.student_id) p.id, p.student_id
      FROM odchod_povereni p
     WHERE p.student_id = ANY (p_student_ids)
       AND p.platne_od <= p_datum
       AND (p.nahrazeno_at IS NULL OR (p.nahrazeno_at AT TIME ZONE 'Europe/Prague')::date > p_datum)
     ORDER BY p.student_id, p.created_at DESC
  )
  SELECT v.student_id, r.cas, r.zpusob,
         po.id, po.jmeno, po.telefon,
         'trvale'::TEXT, v.id
    FROM verze v
    JOIN odchod_pravidlo r ON r.povereni_id = v.id
                          AND r.den_v_tydnu = extract(isodow FROM p_datum)::SMALLINT
    LEFT JOIN poverena_osoba po ON po.id = r.osoba_id AND po.zruseno_at IS NULL
   WHERE can_read_student_ext(v.student_id) OR guardian_can_access_student(v.student_id);
$$;

REVOKE ALL     ON FUNCTION odchod_efektivni(UUID[], DATE) FROM PUBLIC, anon;
GRANT  EXECUTE ON FUNCTION odchod_efektivni(UUID[], DATE) TO authenticated;

COMMIT;

-- =============================================================================
-- Kontrola po spuštění (mimo transakci, jen čtení)
-- =============================================================================

-- a) Každá osoba ze staré tabulky má protějšek (přímo, nebo sloučená) — čekáme 0.
SELECT count(*) AS osoby_bez_protejsku
  FROM druzina_vyzvedavajici dv
 WHERE NOT EXISTS (SELECT 1 FROM poverena_osoba po WHERE po.id = dv.id)
   AND dv.zruseno_at IS NULL
   AND NOT EXISTS (
     SELECT 1 FROM poverena_osoba po
       JOIN poverena_osoba_zak z ON z.osoba_id = po.id
       JOIN druzina_enrollments de ON de.id = dv.enrollment_id AND de.student_id = z.student_id
      WHERE lower(btrim(po.jmeno)) = lower(btrim(dv.jmeno))
   );

-- b) Aktivní zápisy ŠD vs. žáci s pověřením — čísla by se měla rovnat.
SELECT
  (SELECT count(DISTINCT student_id) FROM druzina_enrollments
    WHERE date_to IS NULL OR date_to >= odchod_dnes())             AS aktivni_zaci_sd,
  (SELECT count(*) FROM odchod_povereni WHERE nahrazeno_at IS NULL) AS aktivni_povereni;

-- c) Docházka neukazuje na neexistující osobu — čekáme 0.
SELECT count(*) AS dochazka_sirotci
  FROM druzina_dochazka dd
 WHERE dd.vyzvedavajici_id IS NOT NULL
   AND NOT EXISTS (SELECT 1 FROM poverena_osoba po WHERE po.id = dd.vyzvedavajici_id);

-- =============================================================================
-- KONEC MIGRACE 192
-- =============================================================================
