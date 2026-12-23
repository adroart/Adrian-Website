-- Words left on a piece's fire by a guest with no account.
-- OWNED BY ADRIAN-WEBSITE. Applied by hand, after review (migrations/README.md),
-- right after 063 and 064 (it builds on piece_wall_posts):
--   npx wrangler d1 execute adrian-website-preview --remote --file migrations/065_piece_wall_guests.sql
-- Every statement is safe to run twice.
--
-- Adrian, 00:04 UTC 23 December 2026: "requiring the sign in to place them
-- [is] a big blocker for usability... Maybe it's a thing where the goal is not
-- for them to sign in or create an account but to leave their connect", and
-- 00:08: "Maybe they put their Instagram and people can see the other people's
-- wall in the Instagram that's exposed. The whole goal of this is to display
-- it on the public board."
--
-- The shape, and why:
--   * A guest's words are an ordinary piece_wall_posts row, so the record,
--     the holder's abuse-only take down and the studio's restore work the
--     same. Its author_user_id is 'guest-' and a hash of a random token kept
--     on the guest's own device, so they can take their own words down from
--     that device, and nobody can tell who they are from it.
--   * piece_wall_guests holds what the guest chose to show beside the words:
--     a first name and, if they like, an Instagram handle. Both are public.
--   * ip_hash is a one-way hash of where the words came from, used only to
--     slow down a flood of posts. It is never read back to any page.
--   * Like the words, what was shown beside them never changes.

CREATE TABLE IF NOT EXISTS piece_wall_guests (
  post_id TEXT PRIMARY KEY REFERENCES piece_wall_posts(id),
  name TEXT CHECK (name IS NULL OR length(trim(name)) BETWEEN 1 AND 40),
  instagram TEXT CHECK (instagram IS NULL OR (length(instagram) BETWEEN 1 AND 30 AND instagram NOT GLOB '*[^a-z0-9._]*')),
  ip_hash TEXT NOT NULL CHECK (length(ip_hash) BETWEEN 16 AND 128),
  created_at TEXT NOT NULL CHECK (julianday(created_at) IS NOT NULL)
);

CREATE INDEX IF NOT EXISTS piece_wall_guests_from ON piece_wall_guests(ip_hash, created_at);

CREATE TRIGGER IF NOT EXISTS piece_wall_guests_fixed
BEFORE UPDATE ON piece_wall_guests
BEGIN
  SELECT RAISE(ABORT, 'guest_fixed');
END;
