-- People come back to words they left and keep writing on them.
-- OWNED BY ADRIAN-WEBSITE. Applied by hand, after review (migrations/README.md),
-- after 056, 063, 065 and 070:
--   npx wrangler d1 execute adrian-website-preview --remote --file migrations/072_words_added.sql
-- Every statement is safe to run twice.
--
-- Adrian, 13:39 UTC 24 December 2026 (canon/rulings.md G78): "When they write,
-- they cannot remove it, but they can add to it. This is part of the story.
-- This is a living ledger. If they want to add to what they previously wrote,
-- it is possible."
--
-- The shape, and why:
--   * words_added: one row per addition, under one dream, one garden answer or
--     one post at a fire or wall. The first words are never touched. An
--     addition has no home of its own: it is read exactly where, and by
--     exactly whom, the words it follows are read, so private stays private.
--   * Only the writer of the first words adds to them. The database checks.
--   * Nothing is edited or deleted. The one exception is G76: when a private
--     answer is destroyed as its piece passes on, what was added to it goes
--     in the same moment.
--   * words_added_removals: an addition taken down as abuse, on its own, by
--     whoever looks after the piece or by the studio, with why. Kept for good;
--     the studio can put it back.
--   * guest_words_claims: words left with no account that their writer later
--     took into one, so they can come back to them from anywhere. The post
--     itself never changes, and nothing public says it was claimed.

CREATE TABLE IF NOT EXISTS guest_words_claims (
  post_id TEXT PRIMARY KEY REFERENCES piece_wall_posts(id),
  user_id TEXT NOT NULL CHECK (length(trim(user_id)) BETWEEN 1 AND 128 AND user_id NOT LIKE 'guest-%'),
  proved_by TEXT NOT NULL CHECK (proved_by IN ('device', 'email')),
  claimed_at TEXT NOT NULL CHECK (julianday(claimed_at) IS NOT NULL)
);

CREATE INDEX IF NOT EXISTS guest_words_claims_person ON guest_words_claims(user_id, claimed_at);

CREATE TRIGGER IF NOT EXISTS guest_words_claims_guest_only
BEFORE INSERT ON guest_words_claims
WHEN NOT EXISTS (SELECT 1 FROM piece_wall_posts post WHERE post.id = NEW.post_id AND post.author_user_id LIKE 'guest-%')
BEGIN
  SELECT RAISE(ABORT, 'words_not_a_guests');
END;

CREATE TRIGGER IF NOT EXISTS guest_words_claims_fixed
BEFORE UPDATE ON guest_words_claims
BEGIN
  SELECT RAISE(ABORT, 'words_claim_fixed');
END;

CREATE TABLE IF NOT EXISTS words_added (
  id TEXT PRIMARY KEY CHECK (
    typeof(id) = 'text' AND substr(id, 1, 4) = 'wad-' AND length(id) BETWEEN 5 AND 128
  ),
  target_kind TEXT NOT NULL CHECK (target_kind IN ('post', 'dream', 'answer')),
  target_id TEXT NOT NULL CHECK (length(target_id) BETWEEN 1 AND 128),
  author_user_id TEXT NOT NULL CHECK (length(trim(author_user_id)) BETWEEN 1 AND 128),
  body TEXT NOT NULL CHECK (length(trim(body)) BETWEEN 1 AND 4000),
  idempotency_key TEXT NOT NULL CHECK (length(trim(idempotency_key)) BETWEEN 8 AND 128),
  created_at TEXT NOT NULL CHECK (julianday(created_at) IS NOT NULL),
  destroyed_at TEXT CHECK (destroyed_at IS NULL OR julianday(destroyed_at) IS NOT NULL),
  UNIQUE (author_user_id, idempotency_key)
);

CREATE INDEX IF NOT EXISTS words_added_to ON words_added(target_id, created_at, id);
CREATE INDEX IF NOT EXISTS words_added_by ON words_added(author_user_id, created_at);

-- Only the writer of the first words, and only while those words still are.
CREATE TRIGGER IF NOT EXISTS words_added_by_their_writer
BEFORE INSERT ON words_added
WHEN NOT (
  (NEW.target_kind = 'post' AND EXISTS (
    SELECT 1 FROM piece_wall_posts post
      LEFT JOIN guest_words_claims claim ON claim.post_id = post.id
     WHERE post.id = NEW.target_id AND post.removed_at IS NULL
       AND COALESCE(claim.user_id, post.author_user_id) = NEW.author_user_id))
  OR (NEW.target_kind = 'dream' AND EXISTS (
    SELECT 1 FROM collector_dreams dream
     WHERE dream.id = NEW.target_id AND dream.author_user_id = NEW.author_user_id))
  OR (NEW.target_kind = 'answer' AND EXISTS (
    SELECT 1 FROM collector_garden_answers answer
     WHERE answer.id = NEW.target_id AND answer.author_user_id = NEW.author_user_id
       AND answer.destroyed_at IS NULL))
)
BEGIN
  SELECT RAISE(ABORT, 'words_not_yours');
END;

CREATE TRIGGER IF NOT EXISTS words_added_fixed
BEFORE UPDATE ON words_added
WHEN NOT (
  OLD.target_kind = 'answer' AND OLD.destroyed_at IS NULL AND NEW.destroyed_at IS NOT NULL
  AND NEW.body = '-' AND NEW.id = OLD.id AND NEW.target_kind = OLD.target_kind
  AND NEW.target_id = OLD.target_id AND NEW.author_user_id = OLD.author_user_id
  AND NEW.idempotency_key = OLD.idempotency_key AND NEW.created_at = OLD.created_at
  AND EXISTS (SELECT 1 FROM collector_garden_answers answer
               WHERE answer.id = OLD.target_id AND answer.destroyed_at IS NOT NULL)
)
BEGIN
  SELECT RAISE(ABORT, 'words_added_fixed');
END;

CREATE TRIGGER IF NOT EXISTS words_added_kept
BEFORE DELETE ON words_added
BEGIN
  SELECT RAISE(ABORT, 'words_added_fixed');
END;

-- G76: destroyed with the private answer they follow, in the same moment.
CREATE TRIGGER IF NOT EXISTS words_added_destroyed_with_answer
AFTER UPDATE OF destroyed_at ON collector_garden_answers
WHEN OLD.destroyed_at IS NULL AND NEW.destroyed_at IS NOT NULL
BEGIN
  UPDATE words_added SET body = '-', destroyed_at = NEW.destroyed_at
   WHERE target_kind = 'answer' AND target_id = NEW.id AND destroyed_at IS NULL;
END;

CREATE TABLE IF NOT EXISTS words_added_removals (
  id TEXT PRIMARY KEY,
  added_id TEXT NOT NULL REFERENCES words_added(id),
  removed_by TEXT NOT NULL CHECK (removed_by IN ('caretaker', 'studio')),
  removed_by_user_id TEXT NOT NULL CHECK (length(trim(removed_by_user_id)) BETWEEN 1 AND 128),
  reason TEXT NOT NULL CHECK (length(trim(reason)) BETWEEN 1 AND 500),
  created_at TEXT NOT NULL CHECK (julianday(created_at) IS NOT NULL),
  restored_at TEXT CHECK (restored_at IS NULL OR julianday(restored_at) IS NOT NULL)
);

CREATE UNIQUE INDEX IF NOT EXISTS words_added_removals_standing
  ON words_added_removals(added_id) WHERE restored_at IS NULL;

CREATE TRIGGER IF NOT EXISTS words_added_removals_fixed
BEFORE UPDATE OF id, added_id, removed_by, removed_by_user_id, reason, created_at ON words_added_removals
BEGIN
  SELECT RAISE(ABORT, 'words_added_removal_fixed');
END;

CREATE TRIGGER IF NOT EXISTS words_added_removals_kept
BEFORE DELETE ON words_added_removals
BEGIN
  SELECT RAISE(ABORT, 'words_added_removal_fixed');
END;
