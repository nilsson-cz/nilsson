-- =============================================================================
-- Migrace 197 — Pravidla a postupy F2/N2: denní tick upozornění (pg_cron)
-- Datum: 2026-12-08
-- TRD: Nilsson_documentation/daily_notes/TRD-pravidla-a-postupy-F2-2026-12-08.md (§4)
--
-- KONTEXT: /api/cron/pravidla-tick — nové povinnosti (nová verze, nástup,
--   změna role, přeškolení), připomínky před lhůtou a po ní, pondělní souhrn
--   řediteli, termíny revize. Dedup přes pravidla_notifikace_log (migrace 196).
--
-- PŘEDPOKLADY:
--   1) Migrace 196 spuštěna.
--   2) Na produkci (Vercel) je nasazený kód s /api/cron/pravidla-tick
--      — SPOUŠTĚT AŽ PO MERGI A NASAZENÍ, jinak pg_net volá 404.
--   3) Vault secret micro_cron_secret (= CRON_SECRET) existuje (migrace 175).
--   4) Doporučeno nejdřív ručně ověřit plán:
--      GET https://nilsson-two.vercel.app/api/cron/pravidla-tick?dry=1
--      s hlavičkou Authorization: Bearer <CRON_SECRET>.
--
-- Čas: každý den 6:30 UTC = 7:30 v zimě, 8:30 v létě (Praha). Lhůty
--   (§ 305 ZP) jsou kalendářní, proto i o víkendu (TRD O-F2-2).
-- =============================================================================

SELECT cron.unschedule(jobid) FROM cron.job WHERE jobname = 'pravidla-tick';

SELECT cron.schedule(
  'pravidla-tick',
  '30 6 * * *',
  $job$
    SELECT net.http_post(
      url     := 'https://nilsson-two.vercel.app/api/cron/pravidla-tick',
      headers := jsonb_build_object(
        'Authorization', 'Bearer ' || (
          SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'micro_cron_secret'
        ),
        'Content-Type', 'application/json'
      ),
      body    := '{}'::jsonb,
      timeout_milliseconds := 60000
    );
  $job$
);

-- Ověření:
-- SELECT jobid, jobname, schedule, active FROM cron.job WHERE jobname = 'pravidla-tick';   -- 1 řádek, active
-- Výsledek posledních běhů:
-- SELECT r.status, r.return_message, r.start_time FROM cron.job_run_details r
--  WHERE r.jobid = (SELECT jobid FROM cron.job WHERE jobname = 'pravidla-tick')
--  ORDER BY r.start_time DESC LIMIT 5;
-- Co odešlo:
-- SELECT typ, kanal, count(*) FROM pravidla_notifikace_log
--  WHERE odeslano_at > now() - interval '1 day' GROUP BY 1, 2 ORDER BY 1, 2;
