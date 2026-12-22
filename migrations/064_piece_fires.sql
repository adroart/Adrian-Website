-- Each physical piece's own fire: guests who scan the QR beside it feed it,
-- and whoever holds the piece looks after what is left there.
-- OWNED BY ADRIAN-WEBSITE. Applied by hand, after review (migrations/README.md),
-- right after 063 (it builds on piece_wall_posts):
--   npx wrangler d1 execute adrian-website-preview --remote --file migrations/064_piece_fires.sql
-- Every statement is safe to run twice.
--
-- Adrian, 20 December 2026: "every art piece that someone has in their house,
-- if they decide to display the QR by it, their friends and family can really
-- share their impact and feed the energy of it. What a beautiful thing that you
-- can feed a fire of someone else's piece and it lives with the piece forever.
-- The owner of the piece, of course, is a moderator. So if it's me, Adrian, who
-- created the piece and it's in a public place waiting to be sold, I can
-- moderate it. If it's someone who bought the piece and a friend put something
-- weird in there, they can moderate it."
--
-- The shape, and why:
--   * A piece's fire is its wall (migration 063) keyed by the piece's public
--     code (AR-XXXXXXXX, the code its QR opens) rather than a catalogue id. So
--     the words belong to the physical piece and pass with it, forever.
--   * piece_fires: whether the fire is open to new words from guests. A
--     setting holds only for whoever set it: when the piece passes, its fire
--     takes no new words until the new caretaker opens it (their home, their
--     choice). What it already holds stays readable: closing never hides it.
--
-- Adrian, 00:31 UTC 20 December 2026: "You can remove abusive words... But I
-- don't like the idea of someone deleting non-abusive things from my previous
-- owner... the whole idea is it holds the record... only allow moderation of
-- abuse." So:
--   * piece_wall_keeper_removals: abusive words the holder took off their
--     piece's fire, always with which kind of abuse. Only words left while
--     they held it (the code checks), never an earlier caretaker's era. The
--     post's row is never touched or deleted; it is simply no longer shown.
--     The studio can put back words taken down that were not abuse
--     (restored_at). (063's removed_by is for the studio and the writer.)

CREATE TABLE IF NOT EXISTS piece_fires (
  public_code TEXT PRIMARY KEY CHECK (
    typeof(public_code) = 'text' AND length(public_code) = 11 AND substr(public_code, 1, 3) = 'AR-'
  ),
  open INTEGER NOT NULL DEFAULT 0 CHECK (open IN (0, 1)),
  set_by TEXT NOT NULL CHECK (set_by IN ('caretaker', 'studio')),
  set_by_user_id TEXT CHECK (set_by_user_id IS NULL OR length(trim(set_by_user_id)) BETWEEN 1 AND 128),
  updated_at TEXT NOT NULL CHECK (julianday(updated_at) IS NOT NULL)
);

CREATE TABLE IF NOT EXISTS piece_wall_keeper_removals (
  post_id TEXT PRIMARY KEY REFERENCES piece_wall_posts(id),
  public_code TEXT NOT NULL CHECK (length(public_code) = 11 AND substr(public_code, 1, 3) = 'AR-'),
  keeper_user_id TEXT NOT NULL CHECK (length(trim(keeper_user_id)) BETWEEN 1 AND 128),
  abuse TEXT NOT NULL CHECK (abuse IN ('hateful', 'sexual', 'spam', 'private')),
  created_at TEXT NOT NULL CHECK (julianday(created_at) IS NOT NULL),
  restored_at TEXT CHECK (restored_at IS NULL OR julianday(restored_at) IS NOT NULL)
);

-- What was taken down, and when, never changes; only the studio's putting back.
CREATE TRIGGER IF NOT EXISTS piece_wall_keeper_removals_fixed
BEFORE UPDATE OF post_id, public_code, keeper_user_id, abuse, created_at ON piece_wall_keeper_removals
BEGIN
  SELECT RAISE(ABORT, 'keeper_removal_fixed');
END;

CREATE TRIGGER IF NOT EXISTS piece_wall_keeper_removals_kept
BEFORE DELETE ON piece_wall_keeper_removals
BEGIN
  SELECT RAISE(ABORT, 'keeper_removal_fixed');
END;

CREATE INDEX IF NOT EXISTS piece_wall_keeper_removals_piece ON piece_wall_keeper_removals(public_code, created_at);
