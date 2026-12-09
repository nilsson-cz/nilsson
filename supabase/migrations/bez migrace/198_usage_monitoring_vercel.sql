-- =============================================================================
-- Migrace 198 — Provozní monitoring: Vercel funkce (idempotentní)
-- Datum: 2026-12-08
-- Prerekvizita: 067_usage_monitoring.sql
--
-- Přidá dvě metriky Vercelu (Hobby, klouzavých 30 dní) do katalogu prahů:
--   vercel|fluid_memory_gbh  Fluid Provisioned Memory, limit Hobby 360 GB-h
--   vercel|invocations_30d   invokace funkcí,          limit Hobby 1 000 000
-- Adaptér lib/usage-monitor.ts fetchVercel (GET api.vercel.com/v2/usage).
-- Fluid Active CPU (Hobby 4 h) cronem nejde — žádné API ho na Hobby nevrací.
-- Limity jsou editovatelné v UI /dashboard/provoz-sluzeb.
-- =============================================================================

BEGIN;

INSERT INTO usage_thresholds (service, metric, label, unit, manual_limit, warn_ratio, crit_ratio, enabled, poradi) VALUES
  ('vercel', 'fluid_memory_gbh', 'Fluid Provisioned Memory (30 dní)', 'GB-h',     360,     0.80, 0.95, true, 6),
  ('vercel', 'invocations_30d',  'Invokace funkcí (30 dní)',          'invokací', 1000000, 0.80, 0.95, true, 7)
ON CONFLICT (service, metric) DO NOTHING;

COMMIT;

-- Ověření:
--   SELECT service, metric, manual_limit, enabled FROM usage_thresholds WHERE service = 'vercel';  -- 2 řádky
