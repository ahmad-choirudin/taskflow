BEGIN;
ALTER TABLE board_columns ADD COLUMN is_done boolean NOT NULL DEFAULT false;
UPDATE board_columns SET is_done = true WHERE name = 'Done';
COMMIT;
