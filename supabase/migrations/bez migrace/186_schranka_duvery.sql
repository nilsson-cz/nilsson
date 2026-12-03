-- =============================================================================
-- Migrace 186 — Schránka důvěry: základ (F1)
-- Datum: 2026-12-03
--
-- KONTEXT: PRD/TRD schranka-duvery-2026-12-03. Elektronické dvojče fyzické
--   schránky důvěry. Pisatel (žák/rodič) píše bez přihlášení na /duvera,
--   dostane kód (v DB jen HMAC). Obsah zpráv je šifrovaný v aplikaci
--   (AES-256-GCM, lib/duvera/crypto.ts) — v SQL editoru nečitelný.
--
-- BEZPEČNOST:
--   - anon nemá k duvera_* ŽÁDNÝ přístup (žádné politiky, REVOKE).
--   - Pisatel jde výhradně přes server actions se service rolí.
--   - authenticated má jen SELECT politiky přes duvera_ma_pristup()
--     (druhá linie obrany; obsah je stejně šifrovaný).
--   - Vyloučený zaměstnanec (role 'vyloucen') nemá přístup nikdy, ani ředitel.
--
-- ROLE: nová hodnota staff_roles.role = 'metodik_prevence' (hlídá
--   has_role('metodik_prevence')). POZOR: staff_roles má CHECK s výčtem rolí
--   (020) → povolení role řeší až 186b_staff_roles_metodik_prevence.sql.
--
-- Spouštět ručně v Supabase SQL editoru, pak `npm run db:types`.
-- SQL editor dashboardu: bez rovných dvojitých uvozovek v textech.
-- =============================================================================

BEGIN;

-- -----------------------------------------------------------------------------
-- 1. Tabulky
-- -----------------------------------------------------------------------------

CREATE TABLE duvera_podnet (
  id                       UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  zdroj                    TEXT NOT NULL CHECK (zdroj IN ('web', 'papir')),
  typ_pisatele             TEXT NOT NULL DEFAULT 'neuvedeno'
                             CHECK (typ_pisatele IN ('zak', 'rodic', 'neuvedeno')),
  trida_text               TEXT CHECK (trida_text IS NULL OR char_length(trida_text) <= 40),
  tema                     TEXT CHECK (tema IN ('sikana', 'vztahy_trida', 'rodina', 'uceni',
                                                'zdravi', 'napad_pochvala', 'jine')),
  stav                     TEXT NOT NULL DEFAULT 'novy'
                             CHECK (stav IN ('novy', 'resi_se', 'uzavreno')),
  code_hmac                TEXT UNIQUE,
  prijato_datum            DATE NOT NULL DEFAULT (now() AT TIME ZONE 'Europe/Prague')::date,
  created_at               TIMESTAMPTZ NOT NULL DEFAULT now(),
  posledni_pisatel_at      TIMESTAMPTZ,
  posledni_skola_at        TIMESTAMPTZ,
  prvni_reakce_at          TIMESTAMPTZ,
  pripominka_stupen        SMALLINT NOT NULL DEFAULT 0 CHECK (pripominka_stupen BETWEEN 0 AND 2),
  pisatel_navrh_uzavrit_at TIMESTAMPTZ,
  uzavreno_at              TIMESTAMPTZ,
  smazat_po                DATE,
  anonymizovano_at         TIMESTAMPTZ,
  CHECK (zdroj = 'papir' OR code_hmac IS NOT NULL OR anonymizovano_at IS NOT NULL)
);

COMMENT ON TABLE duvera_podnet IS
  'Schránka důvěry — hlavička podnětu (metadata). Obsah v duvera_zprava (šifrovaně). Migrace 186.';
COMMENT ON COLUMN duvera_podnet.code_hmac IS
  'HMAC-SHA256(DUVERA_CODE_PEPPER, normalizovaný kód) hex; samotný kód se neukládá. NULL u papíru a po retenci.';
COMMENT ON COLUMN duvera_podnet.prijato_datum IS
  'Datum přijetí (Praha). Ředitel vidí jen datum, ne čas (PRD D9).';

CREATE TABLE duvera_zprava (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  podnet_id   UUID NOT NULL REFERENCES duvera_podnet(id) ON DELETE CASCADE,
  autor       TEXT NOT NULL CHECK (autor IN ('pisatel', 'skola', 'system')),
  staff_id    UUID REFERENCES staff(id),
  interni     BOOLEAN NOT NULL DEFAULT false,
  body_enc    TEXT NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (autor <> 'skola' OR staff_id IS NOT NULL),
  CHECK (NOT interni OR autor = 'skola')
);
CREATE INDEX idx_duvera_zprava_podnet ON duvera_zprava (podnet_id, created_at);

COMMENT ON COLUMN duvera_zprava.body_enc IS
  'AES-256-GCM jako v1.iv.tag.data (base64url); dešifruje jen server (lib/duvera/crypto.ts).';

CREATE TABLE duvera_ctenar (
  podnet_id   UUID NOT NULL REFERENCES duvera_podnet(id) ON DELETE CASCADE,
  staff_id    UUID NOT NULL REFERENCES staff(id),
  role        TEXT NOT NULL CHECK (role IN ('vybrany', 'druhy', 'nahradnik', 'eskalace', 'vyloucen')),
  pridal      UUID REFERENCES staff(id),
  duvod_enc   TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (podnet_id, staff_id)
);
CREATE INDEX idx_duvera_ctenar_staff ON duvera_ctenar (staff_id);

COMMENT ON TABLE duvera_ctenar IS
  'Kdo podnět čte (vybrany/druhy/nahradnik/eskalace) a kdo nesmí (vyloucen). PK = jedna role na osobu.';

CREATE TABLE duvera_audit (
  id         BIGSERIAL PRIMARY KEY,
  podnet_id  UUID NOT NULL REFERENCES duvera_podnet(id) ON DELETE CASCADE,
  staff_id   UUID REFERENCES staff(id),
  akce       TEXT NOT NULL CHECK (akce IN ('otevrel', 'odpovedel', 'poznamka', 'eskaloval',
                                            'zmenil_stav', 'zmenil_tema', 'zapsal_papir')),
  detail     JSONB,
  at         TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_duvera_audit_podnet ON duvera_audit (podnet_id, at);

COMMENT ON COLUMN duvera_audit.detail IS 'Nikdy obsah zpráv — jen stav/téma/staff_id apod.';

CREATE TABLE duvera_pokus (
  klic   TEXT NOT NULL,
  druh   TEXT NOT NULL CHECK (druh IN ('kod_chyba', 'novy_podnet', 'zprava')),
  okno   TIMESTAMPTZ NOT NULL,
  pocet  INT NOT NULL DEFAULT 1,
  PRIMARY KEY (klic, druh, okno)
);

COMMENT ON TABLE duvera_pokus IS
  'Limity pokusů. klic = HMAC(pepper, datum|ip) nebo id podnětu — IP se neukládá.';

CREATE TABLE duvera_overeni (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  staff_id    UUID NOT NULL REFERENCES staff(id),
  kod_hash    TEXT NOT NULL,
  expires_at  TIMESTAMPTZ NOT NULL,
  pokusy      SMALLINT NOT NULL DEFAULT 0,
  pouzito_at  TIMESTAMPTZ,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_duvera_overeni_staff ON duvera_overeni (staff_id, created_at);

CREATE TABLE duvera_nastaveni (
  id                   BOOLEAN PRIMARY KEY DEFAULT true CHECK (id),
  uzky_seznam          UUID[] NOT NULL DEFAULT '{}',
  nahradnici           UUID[] NOT NULL DEFAULT '{}',
  lhuta_pripominka_dny SMALLINT NOT NULL DEFAULT 2,
  lhuta_eskalace_dny   SMALLINT NOT NULL DEFAULT 4,
  retence_mesice       SMALLINT NOT NULL DEFAULT 12,
  max_vyloucenych      SMALLINT NOT NULL DEFAULT 3,
  updated_at           TIMESTAMPTZ NOT NULL DEFAULT now()
);
INSERT INTO duvera_nastaveni DEFAULT VALUES ON CONFLICT DO NOTHING;

COMMENT ON TABLE duvera_nastaveni IS
  'Jednořádkové nastavení schránky důvěry: užší seznam, náhradníci (pořadí), lhůty ve školních dnech.';

COMMENT ON TABLE staff_roles IS
  'Vedlejší role zaměstnance s platností. Hodnoty: vychovatel, metodik_prevence (migrace 186).';

-- -----------------------------------------------------------------------------
-- 2. RLS — anon nic, authenticated jen SELECT přes helper
-- -----------------------------------------------------------------------------

ALTER TABLE duvera_podnet    ENABLE ROW LEVEL SECURITY;
ALTER TABLE duvera_zprava    ENABLE ROW LEVEL SECURITY;
ALTER TABLE duvera_ctenar    ENABLE ROW LEVEL SECURITY;
ALTER TABLE duvera_audit     ENABLE ROW LEVEL SECURITY;
ALTER TABLE duvera_pokus     ENABLE ROW LEVEL SECURITY;
ALTER TABLE duvera_overeni   ENABLE ROW LEVEL SECURITY;
ALTER TABLE duvera_nastaveni ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON duvera_podnet, duvera_zprava, duvera_ctenar, duvera_audit,
              duvera_pokus, duvera_overeni, duvera_nastaveni FROM anon;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON duvera_podnet, duvera_zprava, duvera_ctenar,
              duvera_audit, duvera_pokus, duvera_overeni, duvera_nastaveni FROM authenticated;
REVOKE ALL ON SEQUENCE duvera_audit_id_seq FROM anon, authenticated;

CREATE OR REPLACE FUNCTION duvera_ma_pristup(p_podnet UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT current_staff_id() IS NOT NULL
     AND EXISTS (SELECT 1 FROM duvera_ctenar
                  WHERE podnet_id = p_podnet
                    AND staff_id  = current_staff_id()
                    AND role <> 'vyloucen')
     AND NOT EXISTS (SELECT 1 FROM duvera_ctenar
                  WHERE podnet_id = p_podnet
                    AND staff_id  = current_staff_id()
                    AND role = 'vyloucen');
$$;

COMMENT ON FUNCTION duvera_ma_pristup(UUID) IS
  'TRUE, pokud je přihlášený aktivní zaměstnanec čtenářem podnětu a není vyloučen. Fail-closed (anon → false). Migrace 186.';

REVOKE ALL ON FUNCTION duvera_ma_pristup(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION duvera_ma_pristup(UUID) TO authenticated, service_role;

CREATE POLICY duvera_podnet_ctenar ON duvera_podnet FOR SELECT TO authenticated
  USING (duvera_ma_pristup(id));
CREATE POLICY duvera_zprava_ctenar ON duvera_zprava FOR SELECT TO authenticated
  USING (duvera_ma_pristup(podnet_id));
CREATE POLICY duvera_ctenar_ctenar ON duvera_ctenar FOR SELECT TO authenticated
  USING (duvera_ma_pristup(podnet_id));
-- duvera_audit, duvera_pokus, duvera_overeni, duvera_nastaveni: bez politik
-- pro authenticated → čte jen server (service role).

-- -----------------------------------------------------------------------------
-- 3. RPC jen pro service roli
-- -----------------------------------------------------------------------------

-- 3.1 Atomické založení podnětu z webu (podnět + první zpráva + čtenáři).
--     p_ctenari = [{staff_id, role}], role ∈ vybrany/druhy/nahradnik/vyloucen.
CREATE OR REPLACE FUNCTION duvera_zaloz_podnet(
  p_typ_pisatele TEXT,
  p_trida_text   TEXT,
  p_code_hmac    TEXT,
  p_body_enc     TEXT,
  p_ctenari      JSONB
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_id  UUID;
  v_now TIMESTAMPTZ := now();
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM jsonb_array_elements(p_ctenari) e WHERE e->>'role' <> 'vyloucen'
  ) THEN
    RAISE EXCEPTION 'duvera_zaloz_podnet: podnet musi mit aspon jednoho ctenare';
  END IF;

  INSERT INTO duvera_podnet (zdroj, typ_pisatele, trida_text, code_hmac, posledni_pisatel_at)
  VALUES ('web', p_typ_pisatele, NULLIF(btrim(p_trida_text), ''), p_code_hmac, v_now)
  RETURNING id INTO v_id;

  INSERT INTO duvera_zprava (podnet_id, autor, body_enc, created_at)
  VALUES (v_id, 'pisatel', p_body_enc, v_now);

  INSERT INTO duvera_ctenar (podnet_id, staff_id, role)
  SELECT v_id, (e->>'staff_id')::UUID, e->>'role'
    FROM jsonb_array_elements(p_ctenari) e;

  RETURN v_id;
END;
$$;

COMMENT ON FUNCTION duvera_zaloz_podnet(TEXT, TEXT, TEXT, TEXT, JSONB) IS
  'Atomické založení webového podnětu. Volá jen server (service role). Migrace 186.';

-- 3.2 Atomické zvýšení čítače limitu; vrací nový počet v okně.
CREATE OR REPLACE FUNCTION duvera_pokus_inc(p_klic TEXT, p_druh TEXT, p_okno TIMESTAMPTZ)
RETURNS INT
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  INSERT INTO duvera_pokus (klic, druh, okno, pocet)
  VALUES (p_klic, p_druh, p_okno, 1)
  ON CONFLICT (klic, druh, okno) DO UPDATE SET pocet = duvera_pokus.pocet + 1
  RETURNING pocet;
$$;

COMMENT ON FUNCTION duvera_pokus_inc(TEXT, TEXT, TIMESTAMPTZ) IS
  'Atomický upsert čítače limitů schránky důvěry. Volá jen server (service role). Migrace 186.';

REVOKE ALL ON FUNCTION duvera_zaloz_podnet(TEXT, TEXT, TEXT, TEXT, JSONB) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION duvera_pokus_inc(TEXT, TEXT, TIMESTAMPTZ)          FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION duvera_zaloz_podnet(TEXT, TEXT, TEXT, TEXT, JSONB) TO service_role;
GRANT EXECUTE ON FUNCTION duvera_pokus_inc(TEXT, TEXT, TIMESTAMPTZ)          TO service_role;

COMMIT;

-- =============================================================================
-- Ověření (po spuštění):
--   SELECT count(*) FROM information_schema.tables WHERE table_name LIKE 'duvera_%';     -- 7
--   SELECT count(*) FROM duvera_nastaveni;                                                 -- 1
--   SELECT has_function_privilege('anon', 'duvera_ma_pristup(uuid)', 'EXECUTE');          -- false
--   SELECT has_function_privilege('anon', 'duvera_pokus_inc(text,text,timestamptz)', 'EXECUTE');            -- false
--   SELECT has_function_privilege('authenticated', 'duvera_zaloz_podnet(text,text,text,text,jsonb)', 'EXECUTE'); -- false
--   SELECT has_table_privilege('anon', 'duvera_zprava', 'SELECT');                        -- false
--
-- Přiřazení role metodika (ručně):
--   INSERT INTO staff_roles (staff_id, role, valid_from)
--   VALUES ('<staff_id>', 'metodik_prevence', CURRENT_DATE);
-- Náhradníci a užší seznam (do F2 ručně):
--   UPDATE duvera_nastaveni SET nahradnici = ARRAY['<vp_id>','<reditel_id>']::uuid[],
--                               uzky_seznam = ARRAY[...]::uuid[], updated_at = now();
-- =============================================================================
