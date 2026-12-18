-- =============================================================================
-- Migrace 204 — Mikrozprávy: skupina „Tým" (všichni zaměstnanci)
-- Datum: 2026-12-18
-- Prerekvizita: 174_mikrozpravy_zaklad.sql, 203_push_subscriptions_user.sql
--
-- Zprávu z Discordu jde poslat i týmu (všem aktivním zaměstnancům), samostatně
-- nebo spolu se třídami. Zaměstnanec je nový typ příjemce:
--
--   A. micro_messages.to_team — příznak „i Tým"; ankety pro Tým zatím ne
--      (hlasuje se za dítě)
--   B. micro_recipients.staff_id — příjemce zaměstnanec; přesně jeden z
--      guardian_id / staff_id. Push podle staff.user_id (migrace 203),
--      jinak e-mail. Děti (micro_recipient_students) zaměstnanec nemá, takže
--      SMS eskalace i počty po dětech (micro_message_stats) se ho netýkají.
--
-- Celé v transakci. Kód (PR Tým) čte nové sloupce → spustit PŘED mergem.
-- =============================================================================

BEGIN;

-- A) Příznak na zprávě
ALTER TABLE micro_messages
  ADD COLUMN IF NOT EXISTS to_team BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE micro_messages DROP CONSTRAINT IF EXISTS micro_team_no_poll;
ALTER TABLE micro_messages
  ADD CONSTRAINT micro_team_no_poll CHECK (NOT to_team OR kind <> 'poll');

COMMENT ON COLUMN micro_messages.to_team IS
  'Zprávu dostanou i všichni aktivní zaměstnanci (skupina Tým). Ne u anket.';

-- B) Příjemce zaměstnanec
ALTER TABLE micro_recipients
  ADD COLUMN IF NOT EXISTS staff_id UUID REFERENCES staff(id);

ALTER TABLE micro_recipients ALTER COLUMN guardian_id DROP NOT NULL;

ALTER TABLE micro_recipients DROP CONSTRAINT IF EXISTS micro_recipient_one;
ALTER TABLE micro_recipients
  ADD CONSTRAINT micro_recipient_one CHECK (num_nonnulls(guardian_id, staff_id) = 1);

ALTER TABLE micro_recipients DROP CONSTRAINT IF EXISTS micro_recipients_message_staff_key;
ALTER TABLE micro_recipients
  ADD CONSTRAINT micro_recipients_message_staff_key UNIQUE (message_id, staff_id);

COMMIT;

-- Ověření (spustit po migraci):
--   SELECT count(*) FROM information_schema.columns
--    WHERE (table_name, column_name) IN (('micro_messages','to_team'), ('micro_recipients','staff_id'));  -- 2
--   SELECT is_nullable FROM information_schema.columns
--    WHERE table_name = 'micro_recipients' AND column_name = 'guardian_id';                              -- YES
--   SELECT count(*) FROM pg_constraint
--    WHERE conname IN ('micro_team_no_poll','micro_recipient_one','micro_recipients_message_staff_key'); -- 3
