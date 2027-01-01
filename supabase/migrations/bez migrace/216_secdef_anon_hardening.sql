-- =============================================================================
--  216 — SECURITY DEFINER funkce spustitelné nepřihlášeným (hygiena 2027-Q1)
-- =============================================================================
--  Zdroj: scripts/db-audit.sql blok #9 proti živé DB, 2027-01-01.
--
--  1) matrika_future_payment_obligations — SKUTEČNÁ DÍRA
--     Funkce obchází RLS a nemá guard. Migrace 114 udělala REVOKE jen pro anon,
--     PUBLIC ale zůstal, takže ji spustí kdokoli: s UUID žáka vrátí jeho platební
--     předpisy. Totéž platí pro každého přihlášeného rodiče.
--     Oprava: podmínka is_director() v těle + REVOKE od PUBLIC.
--     Jediný volající v aplikaci (app/actions/matrika-withdraw.ts) je director-only.
--
--  2) Ostatní SECDEF funkce s guardem — odebrat zbytečný přístup anon/PUBLIC
--     authenticated i service_role mají vlastní přímý GRANT (ověřeno v proacl),
--     REVOKE od PUBLIC jim tedy nic nebere. U trigger funkcí se EXECUTE při
--     spuštění triggeru nekontroluje.
--
--  ZÁMĚRNĚ VYNECHÁNO (REVOKE by rozbil RLS): funkce použité v politikách
--  (has_role, is_director, current_staff_id, can_read_*, enrollment_is_*, …)
--  a is_vp. Dále enrollment_zapis_uzavren: vrací jen ano/ne o uzavření zápisu.
--
--  Spustit RUČNĚ v Supabase SQL editoru. Typy se nemění.
-- =============================================================================

BEGIN;

-- 1) ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.matrika_future_payment_obligations(p_student_id uuid, p_last_day date)
RETURNS TABLE(obligation_id uuid, popis text, amount numeric, matched_amount numeric, paid boolean, due_date date, school_year text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $fn$
  SELECT o.id,
         COALESCE(NULLIF(trim(o.popis), ''), o.type)          AS popis,
         o.amount,
         COALESCE(SUM(m.matched_amount), 0)                   AS matched_amount,
         COALESCE(SUM(m.matched_amount), 0) >= o.amount       AS paid,
         o.due_date,
         o.school_year
    FROM payment_obligations o
    LEFT JOIN payment_matches m ON m.obligation_id = o.id
   WHERE is_director()   -- guard (216): nikdo jiný nedostane ani řádek
     AND o.student_id = p_student_id
     -- Budoucí = školní rok začínající (1. 9. prvního roku v 'YYYY/YYYY')
     -- PO posledním dni docházky. Chytí i předpis 2026/2027 splatný 28. 8.
     AND make_date(left(o.school_year, 4)::int, 9, 1) > p_last_day
   GROUP BY o.id, o.popis, o.type, o.amount, o.due_date, o.school_year
   ORDER BY o.due_date;
$fn$;

REVOKE EXECUTE ON FUNCTION public.matrika_future_payment_obligations(uuid, date) FROM PUBLIC, anon;

-- 2) ---------------------------------------------------------------------------
REVOKE EXECUTE ON FUNCTION public.addresses_sync_msmt_kody() FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.druzina_den_ocekavani(uuid,date) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.druzina_den_set(uuid,date,boolean,text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.druzina_month(uuid,integer,integer) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.druzina_prihlaska_odeslat(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.druzina_prihlaska_rozhodnout(uuid,text,uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.druzina_prihlaska_stornovat(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.druzina_vytvorit_pohledavku(uuid,text,uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.druzina_vyzvedavajici_odebrat(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.druzina_vyzvedavajici_portal() FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.druzina_vyzvedavajici_ulozit(uuid,text,text,uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.enrollment_invite_second_guardian(uuid,text,text,text,text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.get_bulletin_for_guardian(text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.get_consents_for_guardian(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.get_guardian_bulletin_posts(integer) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.get_guardian_unpaid_receivables() FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.get_my_staff_consents() FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.get_student_consent_state(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.lunch_day_roster(date) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.lunch_staff_set_order(uuid,date,boolean) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.matrika_set_rocnik(uuid,smallint,date,text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.matrika_withdraw_student(uuid,date,text,text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.payments_matches_recount_guard() FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.rozvrh_audit() FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.rozvrh_audit_mn() FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.set_consent(uuid,uuid,text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.set_staff_consent(uuid,text) FROM PUBLIC, anon;

COMMIT;

-- Ověření: znovu scripts/db-audit.sql blok #9. Zůstat smí jen funkce používané
-- v RLS politikách, is_vp a enrollment_zapis_uzavren.
