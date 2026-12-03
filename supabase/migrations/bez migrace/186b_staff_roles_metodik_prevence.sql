-- =============================================================================
-- Migrace 186b — staff_roles: povolit roli metodik_prevence
-- Datum: 2026-12-03 (idempotentní)
--
-- PROČ: Schránka důvěry (186) počítá s vedlejší rolí 'metodik_prevence', ale
--   staff_roles má z migrace 020 CHECK s pevným výčtem rolí
--   (director, vp, guide, assistant, vychovatel, readonly) → INSERT padal
--   na staff_roles_role_check (23514).
--
-- Spustit RUČNĚ v Supabase SQL editoru. Typ sloupce se nemění → db:types netřeba.
--
-- KROK 0 (doporučeno): ověřit aktuální výčet na produkci — kdyby ho některá
-- pozdější ruční úprava rozšířila, doplnit ty hodnoty i do nového CHECK níže:
--   SELECT pg_get_constraintdef(oid) FROM pg_constraint
--    WHERE conrelid = 'staff_roles'::regclass AND conname = 'staff_roles_role_check';
-- =============================================================================

BEGIN;

ALTER TABLE staff_roles DROP CONSTRAINT IF EXISTS staff_roles_role_check;

ALTER TABLE staff_roles ADD CONSTRAINT staff_roles_role_check CHECK (role IN (
  'director', 'vp', 'guide', 'assistant', 'vychovatel', 'readonly',
  'metodik_prevence'
));

COMMENT ON COLUMN staff_roles.role IS
  'Sekundární role. vychovatel a metodik_prevence (186b) jsou jen zde, nikoli v staff.role.';

COMMIT;

-- Ověření:
--   SELECT pg_get_constraintdef(oid) FROM pg_constraint
--    WHERE conrelid = 'staff_roles'::regclass AND conname = 'staff_roles_role_check';
--   -- obsahuje metodik_prevence
--
-- Pak přiřazení role:
--   INSERT INTO staff_roles (staff_id, role, valid_from)
--   VALUES ('<staff_id>', 'metodik_prevence', CURRENT_DATE);
