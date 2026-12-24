-- The people a keeper asks onto a piece: family, and one optional second keeper.
-- OWNED BY ADRIAN-WEBSITE. Applied by hand, after review (migrations/README.md):
--   npx wrangler d1 execute adrian-website-preview --remote --file migrations/071_piece_people.sql
-- Every statement is safe to run twice. Nothing reads these while
-- LAUNCH_FLAGS.pieceIsKey is false.
--
-- Adrian, 23 December 2026: "One person has to be the main person in charge of
-- the piece, but they can add another person there in case of divorce or split
-- up or anything." And: "It's not required. But picture a couple with children."
--
--   * piece_invitations: the letter, before the person has an account. Saying
--     yes to it writes the access of migration 033 under the same id, so who is
--     on a piece, taking someone off, and access ending when the piece passes
--     on all stay in one place.
--   * piece_second_keepers: whose access is a second keeper's, right now.

CREATE TABLE IF NOT EXISTS piece_invitations (
  id TEXT PRIMARY KEY CHECK (length(id) = 40 AND substr(id, 1, 4) = 'aci-'),
  keeper_piece_id TEXT NOT NULL REFERENCES keeper_pieces(id),
  keeper_user_id TEXT NOT NULL,
  steward_version INTEGER NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('family', 'second')),
  email TEXT NOT NULL CHECK (length(email) BETWEEN 5 AND 254 AND email = lower(trim(email))),
  token_hash TEXT NOT NULL UNIQUE CHECK (length(token_hash) = 64),
  created_at TEXT NOT NULL CHECK (julianday(created_at) IS NOT NULL),
  expires_at TEXT NOT NULL CHECK (julianday(expires_at) > julianday(created_at)),
  accepted_at TEXT CHECK (accepted_at IS NULL OR julianday(accepted_at) IS NOT NULL),
  taken_back_at TEXT CHECK (taken_back_at IS NULL OR julianday(taken_back_at) IS NOT NULL),
  CHECK (accepted_at IS NULL OR taken_back_at IS NULL)
);

CREATE INDEX IF NOT EXISTS piece_invitations_piece ON piece_invitations(keeper_piece_id, created_at);
CREATE INDEX IF NOT EXISTS piece_invitations_keeper ON piece_invitations(keeper_user_id, created_at);

CREATE VIEW IF NOT EXISTS piece_second_keepers AS
SELECT access.keeper_piece_id, access.contributor_user_id AS user_id, access.granted_at AS since
  FROM artwork_contributor_current_access AS access
  JOIN piece_invitations AS invitation ON invitation.id = access.invitation_id
 WHERE invitation.role = 'second';

-- Access holds only while the piece's steward_version stays the same, and
-- migration 018 raised that number whenever the keeper wrote down a new city.
-- So one change of city quietly took everyone off the piece, and opened words
-- meant for a later keeper. Only a change of keeper raises it now.
DROP TRIGGER IF EXISTS keeper_pieces_steward_version_auto_increment;
CREATE TRIGGER keeper_pieces_steward_version_auto_increment
AFTER UPDATE OF keeper_user_id, claimed_at, released_at
ON keeper_pieces
WHEN NEW.steward_version = OLD.steward_version AND (
  NEW.keeper_user_id IS NOT OLD.keeper_user_id
  OR NEW.claimed_at IS NOT OLD.claimed_at
  OR NEW.released_at IS NOT OLD.released_at
)
BEGIN
  UPDATE keeper_pieces SET steward_version = steward_version + 1 WHERE id = NEW.id;
END;

-- Migration 033 stopped anyone on a piece from ever asking for it. That shut
-- out the very people it is most likely to go to: a partner or a child with the
-- piece in their hands after its keeper dies. They now ask like anyone else,
-- and the keeper is still asked first.
DROP TRIGGER IF EXISTS artwork_claim_requests_contributor_guard;
