-- =============================================================================
-- Migrace 217 — generate_vp_alerts: pravidla podle dnešního modelu VP + zavírání
-- Datum: 2027-01-01 (idempotentní)
-- Prerekvizity: 030 (vp_student_care), 073 (school_year_config), 090 (guard),
--               126 (student_is_attending), 132 (vp_doporuceni).
--
-- PROČ: funkci dosud nikdo nevolal (endpoint /api/cron/vp-alerts chyběl) a verze
--   z 090 by po zapojení cronu:
--   1) spadla u prvního nálezu — system_alerts.entity_id je UUID, funkce ho
--      porovnávala s care_id::TEXT (operator does not exist: uuid = text),
--   2) hlásila i péči z minulých školních let (rollover_vp_care starý záznam
--      nechává active) a žáky, kteří už do školy nechodí,
--   3) brala doporučení ŠPZ z ručního checklistu; od 132 je zdrojem vp_doporuceni,
--   4) nikdy nezavřela alert, jehož příčina pominula.
--
-- CO DĚLÁ:
--   a) vp_alert_nalezy() — čtecí funkce, aktuální nálezy. Slouží i jako náhled
--      nanečisto (viz Kontrola 2). Spustit ji může jen vlastník DB (SQL editor).
--   b) generate_vp_alerts() — podle nálezů zavře otevřené VP alerty, které už
--      neplatí, a založí nové. Signatura, guard i práva beze změny.
--
-- PRAVIDLA (jen status active, aktivní školní rok, docházející žák):
--   spz_expiry              platnost doporučení končí do 60 dnů nebo skončila a není
--                           uložené navazující doporučení s pozdějším koncem
--   spz_review_due          termín přehodnocení do 30 dnů nebo po něm, pokud od
--                           termínu nezačalo platit nové doporučení
--   ivp_overdue             IVP požadováno a poslední hodnocení je starší než rok
--   missing_doporuceni_spz  PO 2–5 a v roce péče neplatí žádný řádek vp_doporuceni
--   missing_souhlas_zz      PO 2–5 a v checklistu není souhlas ZZ. Portálový souhlas
--                           counseling_special (GDPR) se záměrně nepočítá: jde
--                           o zpracování údajů, ne o poskytování PO.
--   missing_ivp             IVP požadováno a v checklistu není
--
-- Migrace sama žádný alert nezaloží ani nezavře. Spustit RUČNĚ v Supabase PŘED
-- nasazením endpointu. Po spuštění: npm run db:types
-- =============================================================================

BEGIN;

CREATE OR REPLACE FUNCTION public.vp_alert_nalezy() RETURNS TABLE(care_id uuid, alert_type text, severity text, message text) LANGUAGE sql STABLE SET search_path = public AS $fn$
  WITH rok AS (
    SELECT left(a.nazev, 4)::int AS zacatek, a.nazev
      FROM (
        SELECT coalesce(
          (SELECT active_year FROM school_year_config WHERE id = 1),
          CASE WHEN extract(month FROM current_date) >= 9
               THEN extract(year FROM current_date)::int || '/' || (extract(year FROM current_date)::int + 1)
               ELSE (extract(year FROM current_date)::int - 1) || '/' || extract(year FROM current_date)::int
          END
        ) AS nazev
      ) a
  ),
  pece AS (
    SELECT vc.*,
           'Žák ' || s.first_name || ' ' || s.last_name AS zak,
           vc.typ_pece IN ('po_2', 'po_3', 'po_4', 'po_5') AS po_2_5,
           replace(vc.typ_pece::text, 'po_', '') AS stupen,
           make_date(rok.zacatek, 9, 1) AS rok_od,
           make_date(rok.zacatek + 1, 8, 31) AS rok_do
      FROM vp_student_care vc
      JOIN rok ON rok.nazev = vc.school_year
      JOIN students s ON s.id = vc.student_id
     WHERE vc.status = 'active'
       AND student_is_attending(vc.student_id)
  )
  SELECT p.id, 'spz_expiry', 'critical',
         p.zak || ': doporučení ŠPZ '
           || CASE WHEN p.spz_valid_until < current_date THEN 'vypršelo ' ELSE 'vyprší ' END
           || to_char(p.spz_valid_until, 'DD.MM.YYYY')
    FROM pece p
   WHERE p.spz_valid_until <= current_date + 60
     AND NOT EXISTS (
       SELECT 1 FROM vp_doporuceni d
        WHERE d.student_id = p.student_id
          AND coalesce(d.ukonceno_k, d.platnost_do, 'infinity'::date) > p.spz_valid_until
     )

  UNION ALL
  SELECT p.id, 'spz_review_due', 'warning',
         p.zak || ': termín přehodnocení ŠPZ ' || to_char(p.spz_review_due, 'DD.MM.YYYY')
    FROM pece p
   WHERE p.spz_review_due <= current_date + 30
     AND NOT EXISTS (
       SELECT 1 FROM vp_doporuceni d
        WHERE d.student_id = p.student_id
          AND d.platnost_od >= p.spz_review_due
     )

  UNION ALL
  SELECT p.id, 'ivp_overdue', 'warning',
         p.zak || ': IVP nebylo hodnoceno od ' || to_char(p.ivp_evaluated_at, 'DD.MM.YYYY')
    FROM pece p
   WHERE p.ivp_required
     AND p.ivp_evaluated_at < current_date - interval '1 year'

  UNION ALL
  -- Překryv se školním rokem péče = stejné pravidlo jako trigger vp_care_z_doporuceni (132).
  SELECT p.id, 'missing_doporuceni_spz', 'critical',
         p.zak || ': chybí doporučení ŠPZ (PO ' || p.stupen || ')'
    FROM pece p
   WHERE p.po_2_5
     AND NOT EXISTS (
       SELECT 1 FROM vp_doporuceni d
        WHERE d.student_id = p.student_id
          AND d.platnost_od <= p.rok_do
          AND coalesce(d.ukonceno_k, d.platnost_do, p.rok_do) >= p.rok_od
     )

  UNION ALL
  SELECT p.id, 'missing_souhlas_zz', 'critical',
         p.zak || ': chybí souhlas ZZ (PO ' || p.stupen || ')'
    FROM pece p
   WHERE p.po_2_5
     AND NOT coalesce((p.dokumenty->'souhlas_zz'->>'exists')::boolean, false)

  UNION ALL
  SELECT p.id, 'missing_ivp', 'warning',
         p.zak || ': IVP je požadováno, ale chybí v dokumentech'
    FROM pece p
   WHERE p.ivp_required
     AND NOT coalesce((p.dokumenty->'ivp'->>'exists')::boolean, false);
$fn$;

REVOKE ALL ON FUNCTION public.vp_alert_nalezy() FROM PUBLIC, anon, authenticated, service_role;

COMMENT ON FUNCTION public.vp_alert_nalezy() IS 'Aktuální nálezy VP (lhůty a chybějící dokumenty), jen čtení. Zdroj pro generate_vp_alerts() a náhled nanečisto. Migrace 217.';

CREATE OR REPLACE FUNCTION public.generate_vp_alerts() RETURNS TABLE(inserted_count integer) LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $fn$
DECLARE
  v_count integer;
BEGIN
  -- Guard z 090: blokuje přihlášeného ne-zaměstnance; cron (service_role) má auth.uid() NULL.
  IF auth.uid() IS NOT NULL AND current_staff_id() IS NULL THEN
    RAISE EXCEPTION 'generate_vp_alerts: přístup jen pro personál';
  END IF;

  -- Zavřít alerty, které už neplatí, i ty, kterým se změnil text (nový termín):
  -- ty se níže založí znovu s aktuálním zněním.
  UPDATE system_alerts sa
     SET resolved_at = now()
   WHERE sa.module = 'vp'
     AND sa.entity_type = 'vp_student_care'
     AND sa.resolved_at IS NULL
     AND NOT EXISTS (
       SELECT 1 FROM vp_alert_nalezy() n
        WHERE n.care_id::text = sa.entity_id::text
          AND n.alert_type = sa.alert_type
          AND n.message = sa.message
     );

  INSERT INTO system_alerts (module, alert_type, severity, entity_type, entity_id, message)
  SELECT 'vp', n.alert_type, n.severity::alert_severity, 'vp_student_care', n.care_id, n.message
    FROM vp_alert_nalezy() n
   WHERE NOT EXISTS (
     SELECT 1 FROM system_alerts sa
      WHERE sa.module = 'vp'
        AND sa.entity_id::text = n.care_id::text
        AND sa.alert_type = n.alert_type
        AND sa.resolved_at IS NULL
   );
  GET DIAGNOSTICS v_count = ROW_COUNT;

  RETURN QUERY SELECT v_count;
END;
$fn$;

REVOKE ALL ON FUNCTION public.generate_vp_alerts() FROM PUBLIC, anon;

COMMIT;

-- Kontrola 1 — práva (čekám: anon false, service_role true, náhled pro authenticated false):
-- SELECT has_function_privilege('anon', 'generate_vp_alerts()', 'EXECUTE') AS anon,
--        has_function_privilege('service_role', 'generate_vp_alerts()', 'EXECUTE') AS service_role,
--        has_function_privilege('authenticated', 'vp_alert_nalezy()', 'EXECUTE') AS nahled_authenticated;
--
-- Kontrola 2 — náhled: kolik alertů založí první běh (nic nezapisuje):
-- SELECT alert_type, severity, count(*) AS pocet FROM vp_alert_nalezy() GROUP BY 1, 2 ORDER BY 2, 1;
