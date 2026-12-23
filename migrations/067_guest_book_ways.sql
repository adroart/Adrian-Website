-- The ways a guest leaves for people to reach them, on a piece's guest book.
-- OWNED BY ADRIAN-WEBSITE. Applied by hand, after review (migrations/README.md),
-- right after 063, 064 and 065 (it builds on piece_wall_posts):
--   npx wrangler d1 execute adrian-website-preview --remote --file migrations/067_guest_book_ways.sql
-- Every statement is safe to run twice.
--
-- Adrian, 12:15 UTC 23 December 2026: "leaves their Instagram as well or their
-- email or website... They can allow people to connect into them", and that
-- whoever holds the piece "can edit it for moderation's sake" (canon G67, G68).
--
-- The shape, and why:
--   * piece_wall_guest_ways: a website, shown beside the words, and an email,
--     which is never shown. The email only lets the site pass a letter on, and
--     only after its owner said yes from their own inbox (confirmed_at), so
--     nobody can sign someone else up. Saying no, stopping later, or taking
--     the words down clears the address for good (stopped_at).
--   * piece_wall_link_removals: one way to reach someone taken down as abuse by
--     whoever holds the piece, leaving the words. Kept like 064's removals:
--     never deleted, only put back by the studio.
--   * piece_wall_letters: that a letter was passed on, and a one-way hash of
--     where it came from, only to slow a flood. Never its words or its sender.

CREATE TABLE IF NOT EXISTS piece_wall_guest_ways (
  post_id TEXT PRIMARY KEY REFERENCES piece_wall_posts(id),
  website TEXT CHECK (website IS NULL OR (length(website) BETWEEN 12 AND 300 AND substr(website, 1, 8) = 'https://')),
  email TEXT CHECK (email IS NULL OR length(email) BETWEEN 5 AND 254),
  confirmed_at TEXT CHECK (confirmed_at IS NULL OR julianday(confirmed_at) IS NOT NULL),
  stopped_at TEXT CHECK (stopped_at IS NULL OR julianday(stopped_at) IS NOT NULL),
  created_at TEXT NOT NULL CHECK (julianday(created_at) IS NOT NULL),
  CHECK (stopped_at IS NULL OR email IS NULL)
);

-- What was shown never changes, and an address can only be cleared, never swapped.
CREATE TRIGGER IF NOT EXISTS piece_wall_guest_ways_fixed
BEFORE UPDATE ON piece_wall_guest_ways
WHEN NEW.post_id IS NOT OLD.post_id OR NEW.website IS NOT OLD.website OR NEW.created_at IS NOT OLD.created_at
  OR (NEW.email IS NOT OLD.email AND NEW.email IS NOT NULL)
  OR (OLD.stopped_at IS NOT NULL AND NEW.stopped_at IS NOT OLD.stopped_at)
BEGIN
  SELECT RAISE(ABORT, 'guest_ways_fixed');
END;

CREATE TABLE IF NOT EXISTS piece_wall_link_removals (
  post_id TEXT NOT NULL REFERENCES piece_wall_posts(id),
  link TEXT NOT NULL CHECK (link IN ('website', 'instagram', 'x', 'facebook', 'tiktok', 'youtube', 'other', 'email')),
  public_code TEXT NOT NULL CHECK (length(public_code) = 11 AND substr(public_code, 1, 3) = 'AR-'),
  keeper_user_id TEXT NOT NULL CHECK (length(trim(keeper_user_id)) BETWEEN 1 AND 128),
  abuse TEXT NOT NULL CHECK (abuse IN ('hateful', 'sexual', 'spam', 'private')),
  created_at TEXT NOT NULL CHECK (julianday(created_at) IS NOT NULL),
  restored_at TEXT CHECK (restored_at IS NULL OR julianday(restored_at) IS NOT NULL),
  PRIMARY KEY (post_id, link)
);

CREATE TRIGGER IF NOT EXISTS piece_wall_link_removals_fixed
BEFORE UPDATE OF post_id, link, public_code, keeper_user_id, abuse, created_at ON piece_wall_link_removals
BEGIN
  SELECT RAISE(ABORT, 'link_removal_fixed');
END;

CREATE TRIGGER IF NOT EXISTS piece_wall_link_removals_kept
BEFORE DELETE ON piece_wall_link_removals
BEGIN
  SELECT RAISE(ABORT, 'link_removal_fixed');
END;

CREATE TABLE IF NOT EXISTS piece_wall_letters (
  id TEXT PRIMARY KEY,
  post_id TEXT NOT NULL REFERENCES piece_wall_posts(id),
  ip_hash TEXT NOT NULL CHECK (length(ip_hash) BETWEEN 16 AND 128),
  created_at TEXT NOT NULL CHECK (julianday(created_at) IS NOT NULL)
);

CREATE INDEX IF NOT EXISTS piece_wall_letters_from ON piece_wall_letters(ip_hash, created_at);
CREATE INDEX IF NOT EXISTS piece_wall_letters_to ON piece_wall_letters(post_id, created_at);
