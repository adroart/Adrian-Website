-- What happens to a keeper's private words when their piece passes on
-- (Adrian, 24 December 2026, canon/rulings.md G76).
-- OWNED BY ADRIAN-WEBSITE. Applied by hand, once, after 056 (migrations/README.md).
-- The ADD COLUMN below cannot run twice.
--
-- The keeper decides: the next keeper reads their private words, or the words
-- are destroyed. No row here means they never chose, and then they are shared.
-- Words that shine, and dreams, are never touched: they stay for good.
--
-- The database does the destroying itself, in the same moment the piece gets a
-- new keeper, so every way a piece can pass obeys the choice.

CREATE TABLE IF NOT EXISTS keeper_private_words_choices (
  keeper_piece_id TEXT NOT NULL REFERENCES keeper_pieces(id) ON DELETE RESTRICT,
  keeper_user_id TEXT NOT NULL CHECK (length(trim(keeper_user_id)) BETWEEN 1 AND 128),
  at_passing TEXT NOT NULL CHECK (at_passing IN ('share', 'destroy')),
  chosen_at TEXT NOT NULL CHECK (julianday(chosen_at) IS NOT NULL),
  PRIMARY KEY (keeper_piece_id, keeper_user_id)
);

ALTER TABLE collector_garden_answers ADD COLUMN destroyed_at TEXT;

-- The words of an answer stay fixed, with one exception: a private answer may
-- be emptied, once, as it is destroyed. The row stays because the light it fed
-- belongs to the piece (G43).
DROP TRIGGER IF EXISTS collector_garden_answers_fixed_words;
CREATE TRIGGER collector_garden_answers_fixed_words
BEFORE UPDATE OF body, question_key, question_text, keeper_piece_id, author_user_id, created_at, id, destroyed_at
ON collector_garden_answers
WHEN NOT (
  OLD.tier <> 'shine' AND NEW.tier = OLD.tier
  AND OLD.destroyed_at IS NULL AND NEW.destroyed_at IS NOT NULL
  AND NEW.body = '-'
  AND NEW.question_text = CASE WHEN OLD.question_key = 'own' THEN '-' ELSE OLD.question_text END
  AND NEW.question_key = OLD.question_key AND NEW.id = OLD.id
  AND NEW.keeper_piece_id = OLD.keeper_piece_id
  AND NEW.author_user_id = OLD.author_user_id AND NEW.created_at = OLD.created_at
)
BEGIN
  SELECT RAISE(ABORT, 'garden_answer_words_fixed');
END;

CREATE TRIGGER IF NOT EXISTS collector_garden_answers_destroyed_stays
BEFORE UPDATE OF tier ON collector_garden_answers
WHEN OLD.destroyed_at IS NOT NULL
BEGIN
  SELECT RAISE(ABORT, 'garden_answer_words_fixed');
END;

CREATE TRIGGER IF NOT EXISTS keeper_private_words_destroyed_on_passing
AFTER UPDATE OF keeper_user_id ON keeper_pieces
WHEN OLD.keeper_user_id IS NOT NULL AND OLD.keeper_user_id IS NOT NEW.keeper_user_id
  AND EXISTS (
    SELECT 1 FROM keeper_private_words_choices choice
     WHERE choice.keeper_piece_id = OLD.id AND choice.keeper_user_id = OLD.keeper_user_id
       AND choice.at_passing = 'destroy'
  )
BEGIN
  UPDATE collector_garden_answers
     SET body = '-',
         question_text = CASE WHEN question_key = 'own' THEN '-' ELSE question_text END,
         destroyed_at = CURRENT_TIMESTAMP
   WHERE keeper_piece_id = OLD.id AND author_user_id = OLD.keeper_user_id
     AND tier <> 'shine' AND destroyed_at IS NULL;

  UPDATE keeper_intentions
     SET body = NULL, content_salt = NULL, erased_at = CURRENT_TIMESTAMP,
         erase_reason = 'keeper_choice_at_passing'
   WHERE piece_id = OLD.piece_id AND edition_number = OLD.edition_number
     AND author_user_id = OLD.keeper_user_id AND erased_at IS NULL;

  DELETE FROM collector_place_milestones
   WHERE keeper_piece_id = OLD.id AND author_user_id = OLD.keeper_user_id
     AND visibility = 'private';

  -- The choice was for this passing. If the piece ever comes back to them they
  -- begin again with nothing chosen.
  DELETE FROM keeper_private_words_choices
   WHERE keeper_piece_id = OLD.id AND keeper_user_id = OLD.keeper_user_id;
END;
