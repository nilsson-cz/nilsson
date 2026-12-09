-- =============================================================================
-- Migrace 200 — Minutové ticky volají Vercel jen když je co dělat
-- Datum: 2026-12-09
-- Prerekvizity: 175 (mikrozpravy-tick + Vault micro_cron_secret), 193+194 (odchody)
--
-- KONTEXT (audit Fluid Active CPU 2026-12-09): pg_cron volal každou minutu
--   /api/cron/mikrozpravy-tick (24/7, ~43 000×/měs.) a /api/cron/odchody-tick
--   (prac. dny 5–17 UTC, ~17 000×/měs.). Skoro vždy naprázdno — a každé volání
--   = spuštění funkce na Vercelu + 6–8 dotazů do DB.
--
-- ŘEŠENÍ: levná předkontrola přímo v DB (funkce *_tick_needed) a net.http_post
--   jen když vrátí true. Podmínky zrcadlí kroky ticků 1:1:
--
--   micro_tick_needed()  ↔ app/api/cron/mikrozpravy-tick/route.ts
--     1) zpráva k rozeslání (scheduled & send_at<=now) nebo zaseknutá 'sending' >5 min
--        (micro_claim_due)
--     2) naléhavá odeslaná, neeskalovaná, sent_at mezi now-2h a now-10min (escalation.ts)
--     2b) odpověď rodiče bez notified_at (replies.ts)
--     3) anketa po uzávěrce bez poll_closed_posted_at (mirror.ts closeDuePolls)
--     3b) zrcadlo k obnově (mirror_dirty, max 1×/50 s) (mirror.ts refreshDirtyMirrors)
--     4) koncept starší 24 h (úklid draftů)
--
--   odchody_tick_needed() ↔ lib/odchody-notify.ts odchodyTick (čas = Europe/Prague)
--     1) výjimka (datum>=dnes, nezrušená, 1 min–24 h stará) bez zprávy v #odchody
--     2) dnešní nezrušená, nepřevzatá, neeskalovaná výjimka (lhůtu dopočte endpoint)
--     3) ranní souhrn: dnes ještě neodeslán a čas v okně [souhrn_cas, +2 h)
--     4) denní úklid: uklid_den <> dnes
--
-- ⚠️ Když se do ticku přidá nový krok, MUSÍ se doplnit i sem, jinak se nespustí.
--
-- Rozvrhy beze změny (mikrozprávy každou minutu, odchody každou minutu v prac. dny
-- 5–17 UTC); mění se jen příkaz. Kód na Vercelu se nemění → lze spustit kdykoli.
-- Celé v transakci; idempotentní (CREATE OR REPLACE + unschedule/schedule).
-- =============================================================================

BEGIN;

CREATE OR REPLACE FUNCTION micro_tick_needed()
RETURNS boolean
LANGUAGE sql
STABLE
SET search_path = public
AS $fn$
  SELECT
       EXISTS (SELECT 1 FROM micro_messages
                WHERE (status = 'scheduled' AND send_at <= now())
                   OR (status = 'sending'   AND updated_at < now() - interval '5 minutes'))
    OR EXISTS (SELECT 1 FROM micro_messages
                WHERE urgent AND status = 'sent' AND escalated_at IS NULL
                  AND sent_at <= now() - interval '10 minutes'
                  AND sent_at >= now() - interval '2 hours')
    OR EXISTS (SELECT 1 FROM micro_replies WHERE notified_at IS NULL)
    OR EXISTS (SELECT 1 FROM micro_messages
                WHERE kind = 'poll' AND status = 'sent'
                  AND poll_closed_posted_at IS NULL AND poll_closes_at <= now())
    OR EXISTS (SELECT 1 FROM micro_messages
                WHERE mirror_dirty AND status IN ('sent', 'retracted')
                  AND discord_mirror_message_id IS NOT NULL
                  AND (mirror_updated_at IS NULL OR mirror_updated_at < now() - interval '50 seconds'))
    OR EXISTS (SELECT 1 FROM micro_messages
                WHERE status = 'draft' AND created_at < now() - interval '24 hours');
$fn$;

CREATE OR REPLACE FUNCTION odchody_tick_needed()
RETURNS boolean
LANGUAGE sql
STABLE
SET search_path = public
AS $fn$
  WITH t AS (
    SELECT (now() AT TIME ZONE 'Europe/Prague')::date AS dnes,
           (now() AT TIME ZONE 'Europe/Prague')::time AS ted
  )
  SELECT
       EXISTS (SELECT 1 FROM odchod_vyjimka v, t
                WHERE v.datum >= t.dnes AND v.zruseno_at IS NULL
                  AND v.created_at < now() - interval '1 minute'
                  AND v.created_at >= now() - interval '24 hours'
                  AND NOT EXISTS (SELECT 1 FROM odchod_discord_zprava z WHERE z.vyjimka_id = v.id))
    OR EXISTS (SELECT 1 FROM odchod_vyjimka v, t
                WHERE v.datum = t.dnes AND v.zruseno_at IS NULL
                  AND v.prevzato_at IS NULL AND v.eskalovano_at IS NULL)
    OR EXISTS (SELECT 1 FROM odchod_nastaveni n, t
                WHERE n.id = 1 AND (
                      (n.souhrn_odeslan_den IS DISTINCT FROM t.dnes
                        AND t.ted >= n.souhrn_cas
                        AND t.ted <  n.souhrn_cas + interval '2 hours')
                   OR n.uklid_den IS DISTINCT FROM t.dnes));
$fn$;

REVOKE ALL ON FUNCTION micro_tick_needed()   FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION odchody_tick_needed() FROM PUBLIC, anon, authenticated;

SELECT cron.unschedule(jobid) FROM cron.job WHERE jobname = 'mikrozpravy-tick';
SELECT cron.schedule(
  'mikrozpravy-tick',
  '* * * * *',
  $job$
    SELECT net.http_post(
      url     := 'https://nilsson-two.vercel.app/api/cron/mikrozpravy-tick',
      headers := jsonb_build_object(
        'Authorization', 'Bearer ' || (
          SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'micro_cron_secret'
        ),
        'Content-Type', 'application/json'
      ),
      body    := '{}'::jsonb,
      timeout_milliseconds := 5000
    )
    WHERE public.micro_tick_needed();
  $job$
);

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
    )
    WHERE public.odchody_tick_needed();
  $job$
);

COMMIT;

-- Ověření:
--   SELECT micro_tick_needed(), odchody_tick_needed();          -- obvykle false, false
--   SELECT jobname, schedule, active, command FROM cron.job
--    WHERE jobname IN ('mikrozpravy-tick', 'odchody-tick');      -- 2 řádky, command končí WHERE …_needed()
-- Po pár minutách — běhy jsou 'succeeded' i naprázdno, ale požadavky na Vercel ubydou:
--   SELECT count(*) FROM net._http_response WHERE created > now() - interval '1 hour';
