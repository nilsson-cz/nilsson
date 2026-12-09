-- =============================================================================
-- Migrace 194 — Odchody ze školy F2: minutový tick (pg_cron)
-- Datum: 2026-12-07
--
-- KONTEXT: /api/cron/odchody-tick — eskalace nepřevzatých výjimek (lhůta
--   odchod_nastaveni.eskalace_min), ranní souhrn do #odchody (souhrn_cas),
--   dohnání neodeslaných zpráv a úklid zpráv starších 14 dnů.
--
-- PŘEDPOKLADY:
--   1) Migrace 193 spuštěna.
--   2) Na produkci (Vercel) je nasazený kód s /api/cron/odchody-tick
--      — SPOUŠTĚT AŽ PO MERGI A NASAZENÍ, jinak pg_net volá 404.
--   3) Vault secret micro_cron_secret (= CRON_SECRET) existuje (migrace 175).
--
-- Čas: každou minutu 5:00–17:59 UTC v pracovní dny = 6:00–18:59 v zimě,
--   7:00–19:59 v létě (Praha). Svátky si endpoint pro ranní souhrn přeskočí sám.
-- =============================================================================

SELECT cron.unschedule(jobid) FROM cron.job WHERE jobname = 'odchody-tick';

SELECT cron.schedule(
  'odchody-tick',
  '* 5-17 * * 1-5',
  $job$
    SELECT net.http_post(
      url     := 'https://nilsson-two.vercel.app/api/cron/odchody-tick',
      headers := jsonb_build_object(
        'Authorization', 'Bearer ' || (
          SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'micro_cron_secret'
        ),
        'Content-Type', 'application/json'
      ),
      body    := '{}'::jsonb,
      timeout_milliseconds := 30000
    );
  $job$
);

-- Ověření:
-- SELECT jobid, jobname, schedule, active FROM cron.job WHERE jobname = 'odchody-tick';   -- 1 řádek, active
-- Výsledek posledních běhů:
-- SELECT r.status, r.return_message, r.start_time FROM cron.job_run_details r
--  WHERE r.jobid = (SELECT jobid FROM cron.job WHERE jobname = 'odchody-tick')
--  ORDER BY r.start_time DESC LIMIT 5;
