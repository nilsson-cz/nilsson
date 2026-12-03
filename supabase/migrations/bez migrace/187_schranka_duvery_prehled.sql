-- =============================================================================
-- Migrace 187 — Schránka důvěry F2: papír, kontrola schránky, přehled ředitele
-- Datum: 2026-12-03
--
-- KONTEXT: TRD-schranka-duvery-2026-12-03 §2.5–2.6, §7.3.
--   1) duvera_kontrola — záznam o vybrání fyzické schránky (metodik/ředitel).
--   2) duvera_zaloz_papir() — atomické založení papírového podnětu (service role).
--   3) duvera_prehled() — ředitel vidí JEN metadata; podněty, kde je sám
--      vyloučen, nevidí vůbec.
--
-- BEZPEČNOST:
--   - Ředitel se v duvera_prehled() kontroluje přímo přes staff.role a
--     current_staff_id() (fail-closed), NE přes is_director() — ten byl
--     v minulosti fail-open (viz secdef-execute-hardening).
--   - anon nic; zápisy jen service role (server actions).
--
-- Spouštět ručně v Supabase SQL editoru, pak `npm run db:types`.
-- SQL editor dashboardu: bez rovných dvojitých uvozovek v textech.
-- =============================================================================

BEGIN;

-- -----------------------------------------------------------------------------
-- 1. Kontrola fyzické schránky
-- -----------------------------------------------------------------------------

CREATE TABLE duvera_kontrola (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  datum         DATE NOT NULL,
  staff_id      UUID NOT NULL REFERENCES staff(id),
  pocet_listku  SMALLINT NOT NULL DEFAULT 0 CHECK (pocet_listku BETWEEN 0 AND 500),
  poznamka      TEXT CHECK (poznamka IS NULL OR char_length(poznamka) <= 500),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_duvera_kontrola_datum ON duvera_kontrola (datum DESC);

COMMENT ON TABLE duvera_kontrola IS
  'Schránka důvěry — kdy a kdo vybral fyzickou schránku, kolik lístků. Bez obsahu. Migrace 187.';

ALTER TABLE duvera_kontrola ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON duvera_kontrola FROM anon;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON duvera_kontrola FROM authenticated;
-- Bez politik pro authenticated → čte jen server (service role).

-- -----------------------------------------------------------------------------
-- 2. Papírový podnět (atomicky: podnět + volitelný přepis + čtenáři + audit)
--    p_ctenari = [{staff_id, role}], role ∈ vybrany/druhy/vyloucen.
--    p_body_enc '' = bez přepisu (lístek zůstává jen na papíře); p_tema '' = bez tématu.
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION duvera_zaloz_papir(
  p_staff_id      UUID,
  p_prijato_datum DATE,
  p_typ_pisatele  TEXT,
  p_trida_text    TEXT,
  p_tema          TEXT,
  p_body_enc      TEXT,
  p_ctenari       JSONB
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
    RAISE EXCEPTION 'duvera_zaloz_papir: podnet musi mit aspon jednoho ctenare';
  END IF;

  INSERT INTO duvera_podnet (zdroj, typ_pisatele, trida_text, tema, prijato_datum, prvni_reakce_at)
  VALUES ('papir', p_typ_pisatele, NULLIF(btrim(p_trida_text), ''), NULLIF(p_tema, ''), p_prijato_datum, v_now)
  RETURNING id INTO v_id;

  IF NULLIF(p_body_enc, '') IS NOT NULL THEN
    INSERT INTO duvera_zprava (podnet_id, autor, body_enc, created_at)
    VALUES (v_id, 'pisatel', p_body_enc, v_now);
  END IF;

  INSERT INTO duvera_ctenar (podnet_id, staff_id, role, pridal)
  SELECT v_id, (e->>'staff_id')::UUID, e->>'role', p_staff_id
    FROM jsonb_array_elements(p_ctenari) e;

  INSERT INTO duvera_audit (podnet_id, staff_id, akce)
  VALUES (v_id, p_staff_id, 'zapsal_papir');

  RETURN v_id;
END;
$$;

COMMENT ON FUNCTION duvera_zaloz_papir(UUID, DATE, TEXT, TEXT, TEXT, TEXT, JSONB) IS
  'Atomické založení papírového podnětu metodikem. Volá jen server (service role). Migrace 187.';

REVOKE ALL ON FUNCTION duvera_zaloz_papir(UUID, DATE, TEXT, TEXT, TEXT, TEXT, JSONB) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION duvera_zaloz_papir(UUID, DATE, TEXT, TEXT, TEXT, TEXT, JSONB) TO service_role;

-- -----------------------------------------------------------------------------
-- 3. Přehled pro ředitele — jen metadata (PRD D9)
--    Bez obsahu a bez třídy (typ pisatele a téma ano, kvůli statistice).
--    Vyloučení se nevrací. Podněty, kde je ředitel vyloučen, chybí úplně.
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION duvera_prehled()
RETURNS TABLE (
  id              UUID,
  prijato_datum   DATE,
  zdroj           TEXT,
  typ_pisatele    TEXT,
  tema            TEXT,
  stav            TEXT,
  resitel         TEXT,
  pocet_ctenaru   INT,
  odpovezeno      BOOLEAN,
  ceka_na_skolu   BOOLEAN,
  ceka_od         TIMESTAMPTZ,
  pripominka_stupen SMALLINT,
  eskalovano      BOOLEAN,
  uzavreno_datum  DATE
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT p.id,
         p.prijato_datum,
         p.zdroj,
         p.typ_pisatele,
         p.tema,
         p.stav,
         (SELECT s.first_name || ' ' || s.last_name
            FROM duvera_ctenar c JOIN staff s ON s.id = c.staff_id
           WHERE c.podnet_id = p.id AND c.role IN ('vybrany', 'nahradnik')
           ORDER BY c.created_at, c.role DESC
           LIMIT 1),
         (SELECT count(*)::INT FROM duvera_ctenar c
           WHERE c.podnet_id = p.id AND c.role <> 'vyloucen'),
         p.prvni_reakce_at IS NOT NULL,
         p.stav <> 'uzavreno'
           AND p.posledni_pisatel_at IS NOT NULL
           AND (p.posledni_skola_at IS NULL OR p.posledni_skola_at < p.posledni_pisatel_at),
         CASE WHEN p.stav <> 'uzavreno'
                   AND p.posledni_pisatel_at IS NOT NULL
                   AND (p.posledni_skola_at IS NULL OR p.posledni_skola_at < p.posledni_pisatel_at)
              THEN p.posledni_pisatel_at END,
         p.pripominka_stupen,
         EXISTS (SELECT 1 FROM duvera_ctenar c WHERE c.podnet_id = p.id AND c.role = 'eskalace'),
         (p.uzavreno_at AT TIME ZONE 'Europe/Prague')::DATE
    FROM duvera_podnet p
   WHERE current_staff_id() IS NOT NULL
     AND EXISTS (SELECT 1 FROM staff s WHERE s.id = current_staff_id() AND s.role = 'director')
     AND p.anonymizovano_at IS NULL
     AND NOT EXISTS (SELECT 1 FROM duvera_ctenar c
                      WHERE c.podnet_id = p.id
                        AND c.staff_id = current_staff_id()
                        AND c.role = 'vyloucen')
   ORDER BY p.prijato_datum DESC, p.created_at DESC;
$$;

COMMENT ON FUNCTION duvera_prehled() IS
  'Ředitelský přehled schránky důvěry: jen metadata, bez třídy a vyloučených; fail-closed (staff.role). Migrace 187.';

REVOKE ALL ON FUNCTION duvera_prehled() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION duvera_prehled() TO authenticated;

COMMIT;

-- =============================================================================
-- Ověření (po spuštění):
--   SELECT count(*) FROM duvera_kontrola;                                                   -- 0
--   SELECT has_function_privilege('anon', 'duvera_prehled()', 'EXECUTE');                   -- false
--   SELECT has_function_privilege('authenticated',
--     'duvera_zaloz_papir(uuid,date,text,text,text,text,jsonb)', 'EXECUTE');                -- false
--   SELECT * FROM duvera_prehled();   -- v SQL editoru (bez přihlášení) → 0 řádků (fail-closed)
-- =============================================================================
