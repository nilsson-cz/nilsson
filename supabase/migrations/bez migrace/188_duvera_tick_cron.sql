-- =============================================================================
-- Migrace 188 — Schránka důvěry F3: denní tick lhůt (pg_cron)
-- Datum: 2026-12-03
--
-- KONTEXT: TRD-schranka-duvery-2026-12-03 §9. Endpoint /api/cron/duvera-tick
--   hlídá lhůty (připomínka po 2, eskalace po 4 školních dnech) a uklízí limity.
--
-- PŘEDPOKLADY:
--   1) Na produkci (Vercel) je nasazený kód s /api/cron/duvera-tick
--      — SPOUŠTĚT AŽ PO MERGI A NASAZENÍ, jinak pg_net volá 404.
--   2) Vault secret micro_cron_secret (= CRON_SECRET) existuje (migrace 175).
--   3) pg_cron + pg_net zapnuté (migrace 175).
--
-- Čas: 6:30 UTC v pracovní dny = 7:30 v zimě / 8:30 v létě (Praha).
-- Svátky a prázdniny si endpoint přeskočí sám (school_holidays).
-- =============================================================================

SELECT cron.unschedule(jobid) FROM cron.job WHERE jobname = 'duvera-tick';

SELECT cron.schedule(
  'duvera-tick',
  '30 6 * * 1-5',
  $job$
    SELECT net.http_post(
      url     := 'https://nilsson-two.vercel.app/api/cron/duvera-tick',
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
-- SELECT jobid, jobname, schedule, active FROM cron.job WHERE jobname = 'duvera-tick';   -- 1 řádek, active
-- Ruční spuštění (místo čekání do rána):
--   curl -X POST https://nilsson-two.vercel.app/api/cron/duvera-tick -H "Authorization: Bearer <CRON_SECRET>"
-- Výsledek posledních běhů:
-- SELECT r.status, r.return_message, r.start_time FROM cron.job_run_details r
--  WHERE r.jobid = (SELECT jobid FROM cron.job WHERE jobname = 'duvera-tick')
--  ORDER BY r.start_time DESC LIMIT 5;
-- Odpověď endpointu (JSON se souhrnem) je v net._http_response.
