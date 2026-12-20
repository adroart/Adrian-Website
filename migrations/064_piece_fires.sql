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
--   * piece_fires: whether the fire is open to guests, and whether guests'
--     words wait for the holder to read them first. A setting holds only for
--     whoever set it: when the piece passes, its fire stays closed until the
--     new caretaker opens it (their home, their choice). The words stay.
--   * piece_wall_keeper_removals: words the holder took off their piece's
--     fire. The post's row is never touched or deleted; it is simply no
--     longer shown. (063's removed_by is for the studio and the writer.)

CREATE TABLE IF NOT EXISTS piece_fires (
  public_code TEXT PRIMARY KEY CHECK (
    typeof(public_code) = 'text' AND length(public_code) = 11 AND substr(public_code, 1, 3) = 'AR-'
  ),
  open INTEGER NOT NULL DEFAULT 0 CHECK (open IN (0, 1)),
  read_first INTEGER NOT NULL DEFAULT 0 CHECK (read_first IN (0, 1)),
  set_by TEXT NOT NULL CHECK (set_by IN ('caretaker', 'studio')),
  set_by_user_id TEXT CHECK (set_by_user_id IS NULL OR length(trim(set_by_user_id)) BETWEEN 1 AND 128),
  updated_at TEXT NOT NULL CHECK (julianday(updated_at) IS NOT NULL)
);

CREATE TABLE IF NOT EXISTS piece_wall_keeper_removals (
  post_id TEXT PRIMARY KEY REFERENCES piece_wall_posts(id),
  public_code TEXT NOT NULL CHECK (length(public_code) = 11 AND substr(public_code, 1, 3) = 'AR-'),
  keeper_user_id TEXT NOT NULL CHECK (length(trim(keeper_user_id)) BETWEEN 1 AND 128),
  reason TEXT CHECK (reason IS NULL OR length(reason) BETWEEN 1 AND 500),
  created_at TEXT NOT NULL CHECK (julianday(created_at) IS NOT NULL)
);

CREATE INDEX IF NOT EXISTS piece_wall_keeper_removals_piece ON piece_wall_keeper_removals(public_code, created_at);
