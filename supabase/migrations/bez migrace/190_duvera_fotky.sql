-- =============================================================================
-- Migrace 190 — Schránka důvěry: fotky v „Komu se svěřit" (TRD T8)
-- Datum: 2026-12-03
--
-- KONTEXT: dítě pozná člověka spíš podle tváře než podle jména. Ředitel nahraje
--   fotky lidí z užšího seznamu v /dashboard/duvera/prehled.
--
--   1) duvera_nastaveni.fotky — JSONB { staff_id: klíč objektu v bucketu }.
--   2) Bucket duvera-foto — PRIVÁTNÍ (bez storage politik → jen service role).
--      Formulář /duvera dostane krátkodobé podepsané URL, a jen u lidí
--      s platným souhlasem staff_media (foto zaměstnance na web).
--
-- Spouštět ručně v Supabase SQL editoru, pak `npm run db:types`.
-- =============================================================================

BEGIN;

ALTER TABLE duvera_nastaveni
  ADD COLUMN IF NOT EXISTS fotky JSONB NOT NULL DEFAULT '{}'::jsonb;

COMMENT ON COLUMN duvera_nastaveni.fotky IS
  'Fotky do výběru Komu se svěřit: { staff_id: klíč v bucketu duvera-foto }. Zobrazí se jen se souhlasem staff_media. Migrace 190.';

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('duvera-foto', 'duvera-foto', false, 2097152, ARRAY['image/jpeg', 'image/png', 'image/webp'])
ON CONFLICT (id) DO NOTHING;

COMMIT;

-- Ověření:
--   SELECT fotky FROM duvera_nastaveni;                                   -- {}
--   SELECT id, public, file_size_limit FROM storage.buckets WHERE id = 'duvera-foto';   -- public = false
