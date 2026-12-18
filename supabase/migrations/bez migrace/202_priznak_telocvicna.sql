-- =============================================================================
-- Migrace 202 — Třídnice: příznak bloku „Tělocvična"
-- Datum: 2026-12-16 (idempotentní)
-- Prerekvizita: 066_tridnice_priznaky.sql (číselník tridnice_priznak_typ)
--
-- Nový typ příznaku = jen seed řádek (model 066). Bez výběru osoby,
-- s volitelnou poznámkou. Na /dashboard/tridni-kniha/priznaky se objeví
-- automaticky ve filtru „Příznak" i v CSV.
-- =============================================================================

INSERT INTO tridnice_priznak_typ (kod, nazev, ikona, ma_osobu, ma_poznamku, poradi)
VALUES ('telocvicna', 'Tělocvična', '🤸', false, true, 1)
ON CONFLICT (kod) DO NOTHING;

-- Ověření:
--   SELECT kod, nazev, ma_osobu, ma_poznamku, poradi FROM tridnice_priznak_typ ORDER BY poradi;
--   -- 'hospitace' (0), 'telocvicna' (1)
