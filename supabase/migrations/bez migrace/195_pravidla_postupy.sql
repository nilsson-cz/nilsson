-- =============================================================================
-- Migrace 195 — Pravidla a postupy F1: verze vnitřních dokumentů + seznámení
-- Datum: 2026-12-08
-- PRD: Nilsson_documentation/daily_notes/PRD-pravidla-a-postupy-2026-12-07.md
-- TRD: Nilsson_documentation/daily_notes/TRD-pravidla-a-postupy-F1-2026-12-07.md
--
-- Závislosti:
--   183  current_staff_id() (NULL po employment_end)
--   186b staff_roles.role CHECK (vychovatel, metodik_prevence …)
--        is_director(), set_updated_at() (starší migrace)
--
-- Co dělá:
--   A. pravidla_kategorie, pravidla_dokument, pravidla_verze, pravidla_potvrzeni
--   B. triggery: zamčení verze po prvním potvrzení (D6), invalidace cache
--      razítkované kopie, zákaz smazání zamčené verze
--   C. funkce pravidla_dnes(), staff_aktualni_role(), pravidla_stav()
--   D. RLS — čtou aktivní zaměstnanci, zapisuje ředitel; potvrzení zapisuje
--      jen service role (server action doplní IP/UA)
--   E. privátní Storage bucket „pravidla" (PDF ≤ 20 MB)
--   F. seed kategorií
--
-- Spouštět ručně v Supabase SQL editoru (celý soubor najednou — je v transakci),
-- pak `npm run db:types`. Kontrolní SELECTy jsou na konci (mimo transakci).
-- =============================================================================

BEGIN;

-- -----------------------------------------------------------------------------
-- A. Tabulky
-- -----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS pravidla_kategorie (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nazev      text NOT NULL UNIQUE CHECK (btrim(nazev) <> ''),
  poradi     int  NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS pravidla_dokument (
  id                         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kategorie_id               uuid NOT NULL REFERENCES pravidla_kategorie(id) ON DELETE RESTRICT,
  nazev                      text NOT NULL CHECK (btrim(nazev) <> ''),
  popis                      text,
  interval_preskoleni_mesice int CHECK (interval_preskoleni_mesice BETWEEN 1 AND 120),
  datum_revize               date,
  zruseno_k                  date,
  zruseno_poznamka           text,
  created_by                 uuid REFERENCES staff(id) ON DELETE SET NULL,
  created_at                 timestamptz NOT NULL DEFAULT now(),
  updated_at                 timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS pravidla_dokument_kat_idx ON pravidla_dokument (kategorie_id);

CREATE TABLE IF NOT EXISTS pravidla_verze (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  dokument_id        uuid NOT NULL REFERENCES pravidla_dokument(id) ON DELETE RESTRICT,
  major              int  NOT NULL CHECK (major >= 1),
  minor              int  NOT NULL DEFAULT 0 CHECK (minor >= 0),
  oznaceni           text,
  cj                 text,
  platnost_od        date NOT NULL,
  schvalil           text,
  popis_zmen         text NOT NULL CHECK (btrim(popis_zmen) <> ''),
  vyzaduje_potvrzeni boolean NOT NULL,
  lhuta_dni          int  NOT NULL DEFAULT 14 CHECK (lhuta_dni BETWEEN 1 AND 15),  -- D25 (ZP § 305)
  cilove_role        text[],                                                      -- NULL = všichni
  priorita           boolean NOT NULL DEFAULT false,
  zverejnit_web      boolean NOT NULL DEFAULT false,
  kod                text NOT NULL UNIQUE CHECK (kod ~ '^[A-Z2-9]{12}$'),
  storage_path       text NOT NULL,
  sha256             text NOT NULL CHECK (sha256 ~ '^[0-9a-f]{64}$'),
  velikost_b         int  NOT NULL CHECK (velikost_b > 0),
  pocet_stran        int  NOT NULL CHECK (pocet_stran > 0),
  razitko_path       text,
  nahral_staff_id    uuid REFERENCES staff(id) ON DELETE SET NULL,
  nahrano_at         timestamptz NOT NULL DEFAULT now(),
  updated_at         timestamptz NOT NULL DEFAULT now(),
  zamceno_at         timestamptz,
  CONSTRAINT pravidla_verze_cislo_uniq UNIQUE (dokument_id, major, minor),
  CONSTRAINT pravidla_verze_major_vyzaduje CHECK (vyzaduje_potvrzeni = (minor = 0)),
  CONSTRAINT pravidla_verze_role_neprazdne CHECK (cilove_role IS NULL OR cardinality(cilove_role) > 0)
);
CREATE INDEX IF NOT EXISTS pravidla_verze_dok_idx ON pravidla_verze (dokument_id, major DESC, minor DESC);

CREATE TABLE IF NOT EXISTS pravidla_potvrzeni (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  verze_id        uuid NOT NULL REFERENCES pravidla_verze(id) ON DELETE RESTRICT,
  staff_id        uuid REFERENCES staff(id) ON DELETE RESTRICT,   -- D23: auditní stopa se nemaže
  jmeno_rucne     text,                                           -- O4: osoba bez staff záznamu
  funkce_rucne    text,
  cyklus_od       date,                                           -- F2 periodické přeškolení
  potvrzeno_at    timestamptz NOT NULL DEFAULT now(),
  zpusob          text NOT NULL CHECK (zpusob IN ('aplikace', 'papirove')),
  bez_scrollu     boolean NOT NULL DEFAULT false,
  zapsal_staff_id uuid REFERENCES staff(id) ON DELETE SET NULL,
  poznamka        text,
  ip              inet,
  user_agent      text,
  created_at      timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT pravidla_potvrzeni_kdo CHECK ((staff_id IS NOT NULL) <> (jmeno_rucne IS NOT NULL)),
  CONSTRAINT pravidla_potvrzeni_rucne_papirove CHECK (zpusob = 'papirove' OR staff_id IS NOT NULL)
);
CREATE UNIQUE INDEX IF NOT EXISTS pravidla_potvrzeni_uniq
  ON pravidla_potvrzeni (verze_id, staff_id, cyklus_od) NULLS NOT DISTINCT
  WHERE staff_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS pravidla_potvrzeni_staff_idx ON pravidla_potvrzeni (staff_id);
CREATE INDEX IF NOT EXISTS pravidla_potvrzeni_verze_idx ON pravidla_potvrzeni (verze_id);

COMMENT ON TABLE pravidla_dokument IS 'Pravidla a postupy — trvalá identita dokumentu (PRD 2026-12-07). Migrace 195.';
COMMENT ON TABLE pravidla_verze IS 'Verze dokumentu = nahrané PDF/A + metadata; kod = ověření /overeni/<kod>. Po prvním potvrzení zamčená. Migrace 195.';
COMMENT ON TABLE pravidla_potvrzeni IS 'Potvrzení seznámení (aplikace / papírově). Zápis jen service role. Nemazat (auditní stopa). Migrace 195.';

-- -----------------------------------------------------------------------------
-- B. Triggery
-- -----------------------------------------------------------------------------

DROP TRIGGER IF EXISTS pravidla_dokument_updated_at ON pravidla_dokument;
CREATE TRIGGER pravidla_dokument_updated_at BEFORE UPDATE ON pravidla_dokument
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE OR REPLACE FUNCTION pravidla_verze_zamek()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF OLD.zamceno_at IS NOT NULL THEN
    IF NEW.zamceno_at IS NULL THEN
      RAISE EXCEPTION 'Zamčenou verzi nelze odemknout.' USING ERRCODE = '42501';
    END IF;
    -- Po zamčení smí měnit jen zveřejnění na webu a cache razítkované kopie.
    IF (NEW.dokument_id, NEW.major, NEW.minor, NEW.oznaceni, NEW.cj, NEW.platnost_od,
        NEW.schvalil, NEW.popis_zmen, NEW.vyzaduje_potvrzeni, NEW.lhuta_dni,
        NEW.cilove_role, NEW.priorita, NEW.kod, NEW.storage_path, NEW.sha256,
        NEW.velikost_b, NEW.pocet_stran, NEW.nahral_staff_id, NEW.nahrano_at)
       IS DISTINCT FROM
       (OLD.dokument_id, OLD.major, OLD.minor, OLD.oznaceni, OLD.cj, OLD.platnost_od,
        OLD.schvalil, OLD.popis_zmen, OLD.vyzaduje_potvrzeni, OLD.lhuta_dni,
        OLD.cilove_role, OLD.priorita, OLD.kod, OLD.storage_path, OLD.sha256,
        OLD.velikost_b, OLD.pocet_stran, OLD.nahral_staff_id, OLD.nahrano_at) THEN
      RAISE EXCEPTION 'Verze je zamčená (už ji někdo potvrdil). Oprava = nová verze.'
        USING ERRCODE = '42501';
    END IF;
  END IF;

  -- Obsah razítka (číslo verze, platnost, originál) se změnil → zahodit cache.
  IF (NEW.storage_path, NEW.platnost_od, NEW.major, NEW.minor)
     IS DISTINCT FROM (OLD.storage_path, OLD.platnost_od, OLD.major, OLD.minor) THEN
    NEW.razitko_path := NULL;
  END IF;

  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS pravidla_verze_zamek ON pravidla_verze;
CREATE TRIGGER pravidla_verze_zamek BEFORE UPDATE ON pravidla_verze
  FOR EACH ROW EXECUTE FUNCTION pravidla_verze_zamek();

CREATE OR REPLACE FUNCTION pravidla_verze_zamek_del()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF OLD.zamceno_at IS NOT NULL THEN
    RAISE EXCEPTION 'Zamčenou verzi nelze smazat.' USING ERRCODE = '42501';
  END IF;
  RETURN OLD;
END;
$$;

DROP TRIGGER IF EXISTS pravidla_verze_zamek_del ON pravidla_verze;
CREATE TRIGGER pravidla_verze_zamek_del BEFORE DELETE ON pravidla_verze
  FOR EACH ROW EXECUTE FUNCTION pravidla_verze_zamek_del();

CREATE OR REPLACE FUNCTION pravidla_potvrzeni_zamkni()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  UPDATE pravidla_verze SET zamceno_at = now()
   WHERE id = NEW.verze_id AND zamceno_at IS NULL;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS pravidla_potvrzeni_zamkni ON pravidla_potvrzeni;
CREATE TRIGGER pravidla_potvrzeni_zamkni AFTER INSERT ON pravidla_potvrzeni
  FOR EACH ROW EXECUTE FUNCTION pravidla_potvrzeni_zamkni();

-- -----------------------------------------------------------------------------
-- C. Funkce
-- -----------------------------------------------------------------------------

-- Dnešní datum v Praze (DB běží v UTC).
CREATE OR REPLACE FUNCTION pravidla_dnes()
RETURNS date
LANGUAGE sql
STABLE
AS $$ SELECT (now() AT TIME ZONE 'Europe/Prague')::date $$;

-- Aktuální role zaměstnance: staff.role ∪ platné staff_roles.role.
CREATE OR REPLACE FUNCTION staff_aktualni_role(p_staff_id uuid)
RETURNS text[]
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT coalesce(array_agg(DISTINCT r), '{}'::text[]) FROM (
    SELECT s.role::text AS r FROM staff s WHERE s.id = p_staff_id
    UNION ALL
    SELECT sr.role FROM staff_roles sr
     WHERE sr.staff_id = p_staff_id
       AND sr.valid_from <= pravidla_dnes()
       AND (sr.valid_to IS NULL OR sr.valid_to >= pravidla_dnes())
  ) x
$$;

-- Stav povinnosti (zaměstnanec × dokument) — TRD §3.
-- p_staff_id NULL = všichni aktivní zaměstnanci (jen ředitel).
CREATE OR REPLACE FUNCTION pravidla_stav(p_staff_id uuid DEFAULT NULL)
RETURNS TABLE (
  staff_id        uuid,
  dokument_id     uuid,
  verze_id        uuid,
  major           int,
  minor           int,
  stav            text,
  lhuta_do        date,
  potvrzeni_id    uuid,
  potvrzeno_at    timestamptz,
  potvrzeno_verze text
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
#variable_conflict use_column
DECLARE
  v_self uuid := current_staff_id();
  v_dnes date := pravidla_dnes();
BEGIN
  IF v_self IS NULL THEN
    RAISE EXCEPTION 'Jen pro zaměstnance.' USING ERRCODE = '42501';
  END IF;
  IF (p_staff_id IS NULL OR p_staff_id <> v_self) AND NOT is_director() THEN
    RAISE EXCEPTION 'Stav ostatních vidí jen ředitel.' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  WITH zam AS (
    SELECT s.id, s.employment_start, staff_aktualni_role(s.id) AS role
      FROM staff s
     WHERE s.user_id IS NOT NULL
       AND (s.employment_end IS NULL OR s.employment_end >= v_dnes)
       AND (p_staff_id IS NULL OR s.id = p_staff_id)
  ),
  posl AS (            -- nejnovější verze živého dokumentu (vč. budoucí, D11)
    SELECT DISTINCT ON (v.dokument_id) v.*
      FROM pravidla_verze v
      JOIN pravidla_dokument d ON d.id = v.dokument_id
     WHERE d.zruseno_k IS NULL OR d.zruseno_k > v_dnes
     ORDER BY v.dokument_id, v.major DESC, v.minor DESC
  ),
  par AS (
    SELECT z.id AS s_id, z.employment_start, z.role AS z_role,
           p.dokument_id AS d_id, p.id AS v_id, p.major AS v_major, p.minor AS v_minor,
           p.cilove_role, p.priorita,
           (h.nahrano_at AT TIME ZONE 'Europe/Prague')::date AS vydano,
           h.lhuta_dni AS h_lhuta
      FROM zam z
     CROSS JOIN posl p
      JOIN pravidla_verze h
        ON h.dokument_id = p.dokument_id AND h.major = p.major AND h.minor = 0
  ),
  vyp AS (
    SELECT par.*,
           (par.cilove_role IS NULL OR par.cilove_role && par.z_role) AS tyka,
           GREATEST(
             par.vydano,
             par.employment_start,
             CASE WHEN par.cilove_role IS NOT NULL THEN (
               SELECT min(sr.valid_from) FROM staff_roles sr
                WHERE sr.staff_id = par.s_id
                  AND sr.role = ANY (par.cilove_role)
                  AND sr.valid_from <= v_dnes
                  AND (sr.valid_to IS NULL OR sr.valid_to >= v_dnes)
             ) END
           ) AS zaklad
      FROM par
  )
  SELECT vyp.s_id, vyp.d_id, vyp.v_id, vyp.v_major, vyp.v_minor,
         CASE
           WHEN NOT vyp.tyka THEN 'netyka'
           WHEN pot.id IS NOT NULL THEN 'potvrzeno'
           WHEN v_dnes > vyp.zaklad + CASE
                  WHEN vyp.zaklad = vyp.vydano THEN vyp.h_lhuta
                  WHEN vyp.priorita THEN 3
                  ELSE 14 END THEN 'po_lhute'
           ELSE 'ceka'
         END,
         CASE WHEN vyp.tyka THEN vyp.zaklad + CASE
                  WHEN vyp.zaklad = vyp.vydano THEN vyp.h_lhuta
                  WHEN vyp.priorita THEN 3
                  ELSE 14 END END,
         pot.id, pot.potvrzeno_at, pot.verze_txt
    FROM vyp
    LEFT JOIN LATERAL (
      SELECT pp.id, pp.potvrzeno_at, (pv.major || '.' || pv.minor) AS verze_txt
        FROM pravidla_potvrzeni pp
        JOIN pravidla_verze pv ON pv.id = pp.verze_id
       WHERE pp.staff_id = vyp.s_id
         AND pv.dokument_id = vyp.d_id
         AND pv.major = vyp.v_major       -- drobná oprava přenáší potvrzení (D5)
         AND pp.cyklus_od IS NULL         -- F2: aktuální cyklus přeškolení
       ORDER BY pp.potvrzeno_at DESC
       LIMIT 1
    ) pot ON true;
END;
$$;

COMMENT ON FUNCTION pravidla_stav(uuid) IS
  'Stav seznámení zaměstnanec × dokument: netyka|potvrzeno|ceka|po_lhute + lhůta (TRD §3). Ostatní vidí jen ředitel. Migrace 195.';

REVOKE EXECUTE ON FUNCTION pravidla_stav(uuid) FROM public, anon;
GRANT  EXECUTE ON FUNCTION pravidla_stav(uuid) TO authenticated;
REVOKE EXECUTE ON FUNCTION staff_aktualni_role(uuid) FROM public, anon;
GRANT  EXECUTE ON FUNCTION staff_aktualni_role(uuid) TO authenticated;

-- -----------------------------------------------------------------------------
-- D. RLS
-- -----------------------------------------------------------------------------

ALTER TABLE pravidla_kategorie ENABLE ROW LEVEL SECURITY;
ALTER TABLE pravidla_dokument  ENABLE ROW LEVEL SECURITY;
ALTER TABLE pravidla_verze     ENABLE ROW LEVEL SECURITY;
ALTER TABLE pravidla_potvrzeni ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON pravidla_kategorie, pravidla_dokument, pravidla_verze, pravidla_potvrzeni FROM anon;

-- Kategorie
DROP POLICY IF EXISTS pravidla_kategorie_select ON pravidla_kategorie;
CREATE POLICY pravidla_kategorie_select ON pravidla_kategorie
  FOR SELECT TO authenticated USING (current_staff_id() IS NOT NULL);
DROP POLICY IF EXISTS pravidla_kategorie_write ON pravidla_kategorie;
CREATE POLICY pravidla_kategorie_write ON pravidla_kategorie
  FOR ALL TO authenticated USING (is_director()) WITH CHECK (is_director());

-- Dokumenty
DROP POLICY IF EXISTS pravidla_dokument_select ON pravidla_dokument;
CREATE POLICY pravidla_dokument_select ON pravidla_dokument
  FOR SELECT TO authenticated USING (current_staff_id() IS NOT NULL);
DROP POLICY IF EXISTS pravidla_dokument_write ON pravidla_dokument;
CREATE POLICY pravidla_dokument_write ON pravidla_dokument
  FOR ALL TO authenticated USING (is_director()) WITH CHECK (is_director());

-- Verze
DROP POLICY IF EXISTS pravidla_verze_select ON pravidla_verze;
CREATE POLICY pravidla_verze_select ON pravidla_verze
  FOR SELECT TO authenticated USING (current_staff_id() IS NOT NULL);
DROP POLICY IF EXISTS pravidla_verze_write ON pravidla_verze;
CREATE POLICY pravidla_verze_write ON pravidla_verze
  FOR ALL TO authenticated USING (is_director()) WITH CHECK (is_director());

-- Potvrzení: čtení vlastní / ředitel; zápis jen service role (žádná policy).
DROP POLICY IF EXISTS pravidla_potvrzeni_select ON pravidla_potvrzeni;
CREATE POLICY pravidla_potvrzeni_select ON pravidla_potvrzeni
  FOR SELECT TO authenticated
  USING (staff_id = current_staff_id() OR is_director());

-- -----------------------------------------------------------------------------
-- E. Storage — privátní bucket, bez policies (jen service role + signed URL)
-- -----------------------------------------------------------------------------

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('pravidla', 'pravidla', false, 20971520, ARRAY['application/pdf'])
ON CONFLICT (id) DO NOTHING;

-- -----------------------------------------------------------------------------
-- F. Seed kategorií (ředitel je může přejmenovat)
-- -----------------------------------------------------------------------------

INSERT INTO pravidla_kategorie (nazev, poradi) VALUES
  ('Školní legislativa', 10),
  ('Provoz', 20),
  ('Krizové postupy', 30),
  ('Ochrana osobních údajů', 40),
  ('Metodiky a postupy', 50)
ON CONFLICT (nazev) DO NOTHING;

COMMIT;

-- =============================================================================
-- Ověření (spouštět po migraci):
-- SELECT count(*) FROM pravidla_kategorie;                                  -- 5
-- SELECT id, public, file_size_limit FROM storage.buckets WHERE id = 'pravidla'; -- false, 20971520
-- SELECT tgname FROM pg_trigger WHERE tgrelid IN ('pravidla_verze'::regclass, 'pravidla_potvrzeni'::regclass) AND NOT tgisinternal;
--   -- pravidla_verze_zamek, pravidla_verze_zamek_del, pravidla_potvrzeni_zamkni
-- SELECT has_function_privilege('anon', 'pravidla_stav(uuid)', 'EXECUTE');   -- false
-- SELECT staff_aktualni_role(id), last_name FROM staff WHERE employment_end IS NULL LIMIT 5;
-- =============================================================================
