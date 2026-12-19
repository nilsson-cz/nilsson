-- =============================================================================
-- 206_staff_politiky_mimo_repo.sql
-- Modul Zaměstnanci, F0 (pokračování 205) — odstranění SELECT politik na staff,
-- které v živé DB existují, ale žádná migrace v repu je nezakládá
-- (zjištěno po 205 z pg_policies, 2026-12-19).
--
--   1. Staff is readable by authenticated users — TO authenticated USING (true).
--      Celou tabulku zaměstnanců (jména, e-maily, role, nástup/odchod) četl
--      KAŽDÝ přihlášený: rodiče z portálu i kdokoli, kdo si založí účet přes
--      /zapis/prihlaseni (shouldCreateUser: true). Zaměstnance kryjí
--      staff_select_self / staff_director_select_all / staff_team_select_all;
--      portál čte jen vlastní řádek (app/portal/layout.tsx → staff_select_self);
--      server (Mikrozprávy, cron) čte přes service_role, na který RLS nedopadá.
--      Bývalí zaměstnanci (po employment_end) tím ztrácejí čtení kolegů — záměr.
--   2. staff_read_own — USING (id = auth.uid()). Chybná podmínka (staff.id není
--      auth uid), nikdy nic nepustí; jen šum.
--   3. staff_read_own_by_user_id — USING (user_id = auth.uid()). Duplikát
--      staff_select_self.
--
-- PŘED SPUŠTĚNÍM (zvlášť): ověř, že v živé DB není funkce SECURITY INVOKER ani
-- pohled, který čte staff za rodiče — v repu žádná není, ale tyto 3 politiky
-- ukazují, že DB má i objekty mimo repo:
--   SELECT n.nspname, p.proname
--     FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
--    WHERE n.nspname = 'public' AND NOT p.prosecdef
--      AND p.prosrc ~* '(from|join)\s+(public\.)?staff\M';
--   SELECT viewname FROM pg_views
--    WHERE schemaname = 'public' AND definition ~* '(from|join)\s+(public\.)?staff\M';
-- Očekáváno: funkce 0 řádků; pohledy jen ty, které čtou zaměstnanci
-- (např. v_vykaz_ppc_*). Cokoli jiného mi pošli, než budeš pokračovat.
--
-- Spustit RUČNĚ v Supabase SQL Editoru celé najednou. Idempotentní. Kód se nemění,
-- db:types netřeba. Pořadí vůči 205 / mergi F0 nehraje roli.
-- =============================================================================

BEGIN;

-- Název s mezerami: přes format(%I), aby SQL nepotřebovalo rovné dvojité uvozovky.
DO $$
BEGIN
  EXECUTE format('DROP POLICY IF EXISTS %I ON staff', 'Staff is readable by authenticated users');
END $$;
DROP POLICY IF EXISTS staff_read_own ON staff;
DROP POLICY IF EXISTS staff_read_own_by_user_id ON staff;

COMMIT;

-- -----------------------------------------------------------------------------
-- Ověření (spustit zvlášť):
-- SELECT policyname, cmd FROM pg_policies WHERE tablename = 'staff' ORDER BY policyname;
-- Očekáváno přesně 5 řádků:
--   staff_director_insert      INSERT
--   staff_director_select_all  SELECT
--   staff_director_update_all  UPDATE
--   staff_select_self          SELECT
--   staff_team_select_all      SELECT
-- -----------------------------------------------------------------------------
