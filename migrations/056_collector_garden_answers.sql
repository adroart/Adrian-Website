-- The garden keeps many answers (canon/rulings.md G13, G17; open conflict 17).
-- OWNED BY ADRIAN-WEBSITE. Applied by hand, after review (migrations/README.md):
--   npx wrangler d1 execute adrian-website --remote --file migrations/056_collector_garden_answers.sql
-- Every statement is safe to run twice. Until it is applied the garden API
-- answers 503 garden_unavailable, the dreams wall shows dreams only, and the
-- glow counts no answers; nothing else changes.
--
-- Before this table the garden had one place to put words: the single standing
-- dream (collector_dreams, one current row per piece). An answer to "Why you
-- brought it home" overwrote the dream, so "the more questions answered, the
-- brighter the light" could not happen. Each answer is now its own row.
--
-- The shape, and why:
--   * Many answers per piece and per question. The garden is "any day, for
--     years"; a caretaker may answer the same question again in a later year.
--   * question_key is stable; question_text is the question exactly as it was
--     asked when the answer was placed. Adrian has not written the questions
--     yet (eight placeholders stand in), so the wording WILL change. An answer
--     keeps the question it actually answered. 'own' is the caretaker's own
--     question ("Ask it something of your own"); its text is theirs.
--   * The body never changes once placed. Placing is the act; an edit would
--     make it "a line anyone can edit at any time", which "carries no weight".
--   * The three homes are the dream's three tiers, with the same matrix
--     (migration 042): keep -> shine, keep -> seal (only if never shone),
--     seal -> shine, shine is terminal. Once it shines it stays shining.
--   * Nothing is ever deleted. Adrian tends after publication through
--     collector_garden_shine_removals, never by touching the answer.
--   * No name is ever stored for public use. Shone answers are words with no
--     name, on the piece and on the dreams wall.

CREATE TABLE IF NOT EXISTS collector_garden_answers (
  id TEXT PRIMARY KEY CHECK (
    typeof(id) = 'text' AND substr(id, 1, 4) = 'cga-' AND length(id) BETWEEN 5 AND 128
  ),
  keeper_piece_id TEXT NOT NULL REFERENCES keeper_pieces(id) ON DELETE RESTRICT,
  author_user_id TEXT NOT NULL CHECK (length(trim(author_user_id)) BETWEEN 1 AND 128),
  question_key TEXT NOT NULL CHECK (
    length(question_key) BETWEEN 1 AND 64 AND question_key NOT GLOB '*[^a-z0-9-]*'
  ),
  question_text TEXT NOT NULL CHECK (length(trim(question_text)) BETWEEN 1 AND 300),
  body TEXT NOT NULL CHECK (length(trim(body)) BETWEEN 1 AND 4000),
  tier TEXT NOT NULL CHECK (tier IN ('shine', 'keep', 'seal')),
  heirs_may_share INTEGER NOT NULL DEFAULT 1 CHECK (heirs_may_share IN (0, 1)),
  idempotency_key TEXT NOT NULL CHECK (length(trim(idempotency_key)) BETWEEN 8 AND 128),
  created_at TEXT NOT NULL CHECK (julianday(created_at) IS NOT NULL),
  updated_at TEXT NOT NULL CHECK (julianday(updated_at) IS NOT NULL),
  -- Set the moment the answer first shines and never cleared.
  shone_at TEXT CHECK (shone_at IS NULL OR julianday(shone_at) IS NOT NULL),
  UNIQUE (author_user_id, idempotency_key),
  CHECK ((tier = 'shine') = (shone_at IS NOT NULL))
);

CREATE INDEX IF NOT EXISTS collector_garden_answers_piece
  ON collector_garden_answers(keeper_piece_id, created_at, id);
CREATE INDEX IF NOT EXISTS collector_garden_answers_shone
  ON collector_garden_answers(shone_at, id) WHERE tier = 'shine';

-- The body, the question, the piece and the author never change.
CREATE TRIGGER IF NOT EXISTS collector_garden_answers_fixed_words
BEFORE UPDATE OF body, question_key, question_text, keeper_piece_id, author_user_id, created_at, id
ON collector_garden_answers
BEGIN
  SELECT RAISE(ABORT, 'garden_answer_words_fixed');
END;

-- The tier matrix. Shine is terminal; seal never returns to keep; a shone
-- answer can never be sealed (it is already shine, so the first rule holds it).
CREATE TRIGGER IF NOT EXISTS collector_garden_answers_tier_matrix
BEFORE UPDATE OF tier ON collector_garden_answers
WHEN OLD.tier <> NEW.tier
BEGIN
  SELECT CASE
    WHEN OLD.tier = 'shine' THEN RAISE(ABORT, 'shine_is_permanent')
    WHEN OLD.tier = 'seal' AND NEW.tier = 'keep' THEN RAISE(ABORT, 'seal_cannot_keep')
  END;
END;

CREATE TRIGGER IF NOT EXISTS collector_garden_answers_no_delete
BEFORE DELETE ON collector_garden_answers
BEGIN
  SELECT RAISE(ABORT, 'garden_answer_permanent');
END;

-- Adrian tends after publication, never before (G18). A removal stops one
-- shone answer from showing; it does not touch the answer. Append only.
CREATE TABLE IF NOT EXISTS collector_garden_shine_removals (
  id TEXT PRIMARY KEY CHECK (
    typeof(id) = 'text' AND substr(id, 1, 4) = 'cgr-' AND length(id) BETWEEN 5 AND 128
  ),
  answer_id TEXT NOT NULL UNIQUE REFERENCES collector_garden_answers(id) ON DELETE RESTRICT,
  removed_reason TEXT NOT NULL CHECK (length(trim(removed_reason)) BETWEEN 1 AND 500),
  removed_by_user_id TEXT NOT NULL CHECK (length(trim(removed_by_user_id)) BETWEEN 1 AND 128),
  removed_at TEXT NOT NULL CHECK (julianday(removed_at) IS NOT NULL)
);

CREATE TRIGGER IF NOT EXISTS collector_garden_shine_removals_append_only_update
BEFORE UPDATE ON collector_garden_shine_removals
BEGIN
  SELECT RAISE(ABORT, 'garden_removal_permanent');
END;

CREATE TRIGGER IF NOT EXISTS collector_garden_shine_removals_append_only_delete
BEFORE DELETE ON collector_garden_shine_removals
BEGIN
  SELECT RAISE(ABORT, 'garden_removal_permanent');
END;
