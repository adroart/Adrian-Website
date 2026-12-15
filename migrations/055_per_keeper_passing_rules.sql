-- Two passing rules that need a little storage. Applied to production by hand,
-- after review, like 053 and 054. Every statement is safe to run twice, and the
-- code behaves exactly as before while this file is not applied.
--
-- 1. Each keeper meets the artist's sealed message for the first time on their
--    own. The message keeps its single permanent reveal stamp; this table adds
--    one row per (message, keeper) so a later keeper's first opening is
--    recognised. Rows are only ever added, never changed or deleted by the app.
CREATE TABLE IF NOT EXISTS artist_message_reveals (
  message_id     TEXT NOT NULL,
  keeper_user_id TEXT NOT NULL,
  revealed_at    TEXT NOT NULL,
  PRIMARY KEY (message_id, keeper_user_id)
);

-- 2. One locked yearly motivation per keeper, not per piece. The old index
--    (008) counted every author together, so a locked motivation by the
--    previous keeper made the new keeper's confirm for that year fail.
--    Replaced by the same index with the author added. A row whose author is
--    gone (NULL) never collides with another, as before.
DROP INDEX IF EXISTS uniq_keeper_motivation_year;
CREATE UNIQUE INDEX IF NOT EXISTS uniq_keeper_motivation_year_author
  ON keeper_intentions(piece_id, edition_number, sets_for_year, author_user_id)
  WHERE kind = 'motivation' AND confirmed_at IS NOT NULL AND erased_at IS NULL;
