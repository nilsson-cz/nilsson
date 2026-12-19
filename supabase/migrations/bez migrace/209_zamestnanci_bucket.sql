-- =============================================================================
-- 209_zamestnanci_bucket.sql
-- Modul Zaměstnanci, F1 N2 — privátní bucket pro přílohy osobního dotazníku
-- (TRD-zamestnanci-F1-2026-12-19 §6, T6).
--
-- Cesty: nastup/<nastup_id>/<uuid>.<ext>; metadata v zamestnanec_priloha (207).
-- Žádné politiky na storage.objects → přístup jen admin klientem (server
-- action ověří vlastnictví nástupu). Upload jde z prohlížeče přes signed
-- upload URL, stažení přes krátkodobé signed URL.
--
-- Spustit RUČNĚ v Supabase SQL Editoru. Idempotentní (limit a MIME se při
-- opakovaném spuštění srovnají).
-- =============================================================================

BEGIN;

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('zamestnanci', 'zamestnanci', false, 10485760,
        ARRAY['application/pdf', 'image/jpeg', 'image/png', 'image/webp'])
ON CONFLICT (id) DO UPDATE
  SET public = false,
      file_size_limit = EXCLUDED.file_size_limit,
      allowed_mime_types = EXCLUDED.allowed_mime_types;

COMMIT;

-- =============================================================================
-- Ověření (bez úvodních --):
--   SELECT id, public, file_size_limit, allowed_mime_types
--   FROM storage.buckets WHERE id = 'zamestnanci';      -- public = false, 10485760
--   SELECT policyname FROM pg_policies
--   WHERE schemaname = 'storage' AND tablename = 'objects'
--     AND (qual ILIKE '%zamestnanci%' OR with_check ILIKE '%zamestnanci%');   -- 0 řádků
-- =============================================================================
