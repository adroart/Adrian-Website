-- A wall of words for each piece: what people leave when they stand in front
-- of it, and their answers to each other.
-- OWNED BY ADRIAN-WEBSITE. Applied by hand, after review (migrations/README.md):
--   npx wrangler d1 execute adrian-website-preview --remote --file migrations/063_piece_walls.sql
-- Every statement is safe to run twice. Until it is applied the wall API
-- answers 503 wall_unavailable and the wall page says so; nothing else changes.
--
-- Adrian, 16 December 2026 (his friend's idea): "if there's a QR by a public
-- art project, people could put their dreams in it as well maybe people could
-- even respond to each other's and people can have their own name and tag and
-- And contact or account... A digital wall for the piece itself."
--
-- The shape, and why:
--   * One row per post. A post either stands on the wall (parent_id NULL) or
--     answers one that does (one level of answers, so the wall stays readable).
--   * The piece is its catalogue id (FULL_ARCHIVE), checked in code: a wall
--     belongs to the work, wherever it hangs, so a QR beside it can open it.
--   * Who wrote it is the account. The wall shows their name and tag, and
--     their links only where they ticked "share my links" (migration 062).
--   * Nothing is deleted. A post taken down (by Adrian, or by its writer)
--     keeps its row with when, by whom and why; it is simply no longer shown.
--   * approved_at: words show once it is set. Today it is set as they are
--     posted; if Adrian wants to approve each post first, the code leaves it
--     empty until he does (functions/api/_lib/pieceWall.js WALL_NEEDS_APPROVAL).
--   * A visitor can mark a post for Adrian to look at, once per post.

CREATE TABLE IF NOT EXISTS piece_wall_posts (
  id TEXT PRIMARY KEY CHECK (
    typeof(id) = 'text' AND substr(id, 1, 4) = 'pwp-' AND length(id) BETWEEN 5 AND 128
  ),
  artwork_id TEXT NOT NULL CHECK (length(artwork_id) BETWEEN 1 AND 64),
  author_user_id TEXT NOT NULL CHECK (length(trim(author_user_id)) BETWEEN 1 AND 128),
  parent_id TEXT REFERENCES piece_wall_posts(id),
  body TEXT NOT NULL CHECK (length(trim(body)) BETWEEN 1 AND 2000),
  created_at TEXT NOT NULL CHECK (julianday(created_at) IS NOT NULL),
  approved_at TEXT CHECK (approved_at IS NULL OR julianday(approved_at) IS NOT NULL),
  removed_at TEXT CHECK (removed_at IS NULL OR julianday(removed_at) IS NOT NULL),
  removed_by TEXT CHECK (removed_by IS NULL OR removed_by IN ('studio', 'writer')),
  removed_reason TEXT CHECK (removed_reason IS NULL OR length(removed_reason) BETWEEN 1 AND 500)
);

CREATE INDEX IF NOT EXISTS piece_wall_posts_wall ON piece_wall_posts(artwork_id, created_at);
CREATE INDEX IF NOT EXISTS piece_wall_posts_answers ON piece_wall_posts(parent_id, created_at);
CREATE INDEX IF NOT EXISTS piece_wall_posts_writer ON piece_wall_posts(author_user_id, created_at);

-- The words never change once posted.
CREATE TRIGGER IF NOT EXISTS piece_wall_posts_words_fixed
BEFORE UPDATE OF body, artwork_id, author_user_id, parent_id, created_at ON piece_wall_posts
BEGIN
  SELECT RAISE(ABORT, 'wall_post_fixed');
END;

CREATE TABLE IF NOT EXISTS piece_wall_flags (
  post_id TEXT NOT NULL REFERENCES piece_wall_posts(id),
  flagger_user_id TEXT NOT NULL CHECK (length(trim(flagger_user_id)) BETWEEN 1 AND 128),
  created_at TEXT NOT NULL CHECK (julianday(created_at) IS NOT NULL),
  PRIMARY KEY (post_id, flagger_user_id)
);
