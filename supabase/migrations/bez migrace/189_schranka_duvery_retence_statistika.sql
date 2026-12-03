-- =============================================================================
-- Migrace 189 — Schránka důvěry F4: retence a statistika
-- Datum: 2026-12-03
--
-- KONTEXT: TRD-schranka-duvery-2026-12-03 §2.5, §9.4, §10.
--   1) duvera_anonymizuj(p_dnes) — po uplynutí smazat_po (uzavření + retence)
--      smaže obsah: zprávy, čtenáře, audit; vynuluje kód a třídu. Řádek podnětu
--      zůstává jen pro statistiku. Volá denní tick (service role).
--   2) duvera_statistika() — ředitel: per-podnět metadata po měsících
--      VČETNĚ anonymizovaných (měsíc, zdroj, typ, téma, reakce), bez jmen.
--
-- ODCHYLKA OD TRD: řádky 'vyloucen' se při anonymizaci NEMAŽOU. Bez nich by
--   ředitel, kterého pisatel vyloučil, ve statistice po roce uviděl podnět,
--   o kterém nesměl vědět (P4 — vyloučený neví nic). Zůstává jen dvojice
--   podnet × staff, žádný obsah.
--
-- Spouštět ručně v Supabase SQL editoru, pak `npm run db:types`.
-- SQL editor dashboardu: bez rovných dvojitých uvozovek v textech.
-- =============================================================================

BEGIN;

-- -----------------------------------------------------------------------------
-- 1. Anonymizace po retenci
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION duvera_anonymizuj(p_dnes DATE)
RETURNS INT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_ids UUID[];
BEGIN
  SELECT array_agg(id) INTO v_ids
    FROM duvera_podnet
   WHERE stav = 'uzavreno'
     AND smazat_po IS NOT NULL
     AND smazat_po < p_dnes
     AND anonymizovano_at IS NULL;

  IF v_ids IS NULL THEN
    RETURN 0;
  END IF;

  DELETE FROM duvera_zprava WHERE podnet_id = ANY (v_ids);
  DELETE FROM duvera_audit  WHERE podnet_id = ANY (v_ids);
  DELETE FROM duvera_ctenar WHERE podnet_id = ANY (v_ids) AND role <> 'vyloucen';

  UPDATE duvera_podnet
     SET code_hmac        = NULL,
         trida_text       = NULL,
         anonymizovano_at = now()
   WHERE id = ANY (v_ids);

  RETURN array_length(v_ids, 1);
END;
$$;

COMMENT ON FUNCTION duvera_anonymizuj(DATE) IS
  'Retence schránky důvěry: smaže obsah uzavřených podnětů po smazat_po, ponechá metadata a vyloučení. Jen service role. Migrace 189.';

REVOKE ALL ON FUNCTION duvera_anonymizuj(DATE) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION duvera_anonymizuj(DATE) TO service_role;

-- -----------------------------------------------------------------------------
-- 2. Statistika pro ředitele (fail-closed přes staff.role, bez vyloučených)
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION duvera_statistika()
RETURNS TABLE (
  mesic          DATE,
  zdroj          TEXT,
  typ_pisatele   TEXT,
  tema           TEXT,
  odpovezeno     BOOLEAN,
  hodin_do_reakce NUMERIC,
  anonymizovano  BOOLEAN
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT date_trunc('month', p.prijato_datum)::DATE,
         p.zdroj,
         p.typ_pisatele,
         p.tema,
         p.prvni_reakce_at IS NOT NULL,
         CASE WHEN p.zdroj = 'web' AND p.prvni_reakce_at IS NOT NULL
              THEN round(EXTRACT(EPOCH FROM (p.prvni_reakce_at - p.created_at)) / 3600.0, 1) END,
         p.anonymizovano_at IS NOT NULL
    FROM duvera_podnet p
   WHERE current_staff_id() IS NOT NULL
     AND EXISTS (SELECT 1 FROM staff s WHERE s.id = current_staff_id() AND s.role = 'director')
     AND NOT EXISTS (SELECT 1 FROM duvera_ctenar c
                      WHERE c.podnet_id = p.id
                        AND c.staff_id = current_staff_id()
                        AND c.role = 'vyloucen')
   ORDER BY 1 DESC;
$$;

COMMENT ON FUNCTION duvera_statistika() IS
  'Statistika schránky důvěry pro ředitele: měsíc/zdroj/typ/téma/reakce včetně anonymizovaných, bez jmen a bez podnětů, kde je vyloučen. Migrace 189.';

REVOKE ALL ON FUNCTION duvera_statistika() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION duvera_statistika() TO authenticated;

COMMIT;

-- =============================================================================
-- Ověření (po spuštění):
--   SELECT has_function_privilege('authenticated', 'duvera_anonymizuj(date)', 'EXECUTE');  -- false
--   SELECT has_function_privilege('anon', 'duvera_statistika()', 'EXECUTE');               -- false
--   SELECT * FROM duvera_statistika();   -- v SQL editoru (bez přihlášení) → 0 řádků
--   SELECT duvera_anonymizuj(CURRENT_DATE);   -- dnes 0 (nic není po retenci)
-- =============================================================================
