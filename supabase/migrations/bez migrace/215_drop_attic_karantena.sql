-- =============================================================================
--  215 — DROP karanténních tabulek _attic_* (dokončení migrací 094 + 095)
-- =============================================================================
--  Karanténa běží od 2026-08-24, sprint 2027-01-01. Plán byl DROP za 1–2 týdny.
--  Ověřeno v kódu: žádný dotaz na tyto tabulky v app/lib/components/scripts.
--  Ověřeno v typech z živé DB: ukazují na ně jen cizí klíče uvnitř skupiny comm_*.
--
--  NEVRATNÉ. Pojistky:
--   • pokud je v některé tabulce byť jediný řádek, migrace skončí chybou
--     (výjimka _attic_lunch_allergens: 14 řádků = zákonný číselník alergenů
--     1–14, žádná školní data; víc než 14 řádků DROP zastaví),
--   • bez CASCADE: neznámá závislost (view, FK) DROP zastaví,
--   • vše v jedné transakci: buď projde celé, nebo nic.
--
--  Spustit RUČNĚ v Supabase SQL editoru. Potom: npm run db:types
-- =============================================================================

BEGIN;

DO $guard$
DECLARE
  t text;
  neprazdna boolean;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    '_attic_comm_campaign_recipients', '_attic_comm_log', '_attic_comm_campaigns',
    '_attic_hospitace', '_attic_student_notes',
    '_attic_v_staff_id'
  ] LOOP
    EXECUTE format('SELECT EXISTS (SELECT 1 FROM public.%I)', t) INTO neprazdna;
    IF neprazdna THEN
      RAISE EXCEPTION 'Tabulka % není prázdná, DROP zastaven', t;
    END IF;
  END LOOP;
  IF (SELECT count(*) FROM public._attic_lunch_allergens) > 14 THEN
    RAISE EXCEPTION 'V _attic_lunch_allergens je víc než číselník 1–14, DROP zastaven';
  END IF;
END
$guard$;

-- Modul hromadné komunikace: napřed děti, pak rodič
DROP TABLE public._attic_comm_campaign_recipients;
DROP TABLE public._attic_comm_log;
DROP TABLE public._attic_comm_campaigns;

DROP TABLE public._attic_hospitace;
DROP TABLE public._attic_lunch_allergens;
DROP TABLE public._attic_student_notes;
DROP TABLE public._attic_v_staff_id;

-- RLS helper zrušeného modulu, používala ho jen politika na comm_campaigns
DROP FUNCTION public.staff_can_read_campaign(uuid);

COMMIT;

-- Ověření (očekáváno 0 řádků):
--   SELECT relname FROM pg_class WHERE relname LIKE '\_attic\_%' AND relkind = 'r';
