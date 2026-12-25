-- Pieces that found their people before the grid existed, the numbers either
-- side of zero, and the pieces made for one person.
-- OWNED BY ADRIAN-WEBSITE. Applied by hand, after review (migrations/README.md):
--   npx wrangler d1 execute adrian-website-preview --remote --file migrations/074_legacy_pieces.sql
-- Every statement is safe to run twice. Until it is applied, every number reads
-- as it did before (the plain claim order) and nothing is shown as legacy.
--
-- Adrian, 25 December 2026 (canon/rulings.md G81 to G85): "So before this is
-- zero. First pushing the claim, minus one, minus two, minus three, and so on.
-- After this is 1, 2, 3".
--
--   * legacy_pieces: an original bought or made before the system. The number a
--     visitor reads is worked out from this and the permanent claim order
--     (collector_claim_ordinals), which never changes: legacy pieces count down
--     from zero in the order they are claimed, all others count up. So a mark
--     must stand before the claim: one that comes after is quietly not kept,
--     because it would move everyone else's number.
--   * caretaker_door_shown: whoever wrote through the door chose to show their
--     photograph, when and where the piece came to them, and their story.
--     Without a row here all of that stays with Adrian alone.
--   * caretaker_door_shown_removals: the studio took one down. Its row can be
--     lifted, and the words come back.
--   * commissioned_pieces: made for one person, with them. Says nothing about
--     who, or what it cost. The studio marks it and can lift it.

CREATE TABLE IF NOT EXISTS legacy_pieces (
  keeper_piece_id TEXT PRIMARY KEY REFERENCES keeper_pieces(id) ON DELETE RESTRICT,
  source TEXT NOT NULL CHECK (source IN ('door', 'studio')),
  created_at TEXT NOT NULL CHECK (julianday(created_at) IS NOT NULL)
);

-- Pieces already welcomed through the door, before the trigger below exists:
-- no number has been read either side of zero yet, so all of them count.
INSERT OR IGNORE INTO legacy_pieces (keeper_piece_id, source, created_at)
SELECT keeper_piece_id, 'door', MIN(created_at) FROM caretaker_door_welcomes
 WHERE keeper_piece_id NOT IN (SELECT keeper_piece_id FROM legacy_pieces)
 GROUP BY keeper_piece_id;

CREATE TRIGGER IF NOT EXISTS legacy_pieces_before_the_claim
BEFORE INSERT ON legacy_pieces
WHEN EXISTS (SELECT 1 FROM collector_claim_ordinals WHERE keeper_piece_id = NEW.keeper_piece_id)
BEGIN
  SELECT RAISE(IGNORE);
END;

CREATE TRIGGER IF NOT EXISTS legacy_pieces_no_update
BEFORE UPDATE ON legacy_pieces
BEGIN
  SELECT RAISE(ABORT, 'a legacy mark is permanent');
END;

CREATE TRIGGER IF NOT EXISTS legacy_pieces_no_delete
BEFORE DELETE ON legacy_pieces
BEGIN
  SELECT RAISE(ABORT, 'a legacy mark is permanent');
END;

CREATE TABLE IF NOT EXISTS caretaker_door_shown (
  request_id TEXT PRIMARY KEY REFERENCES caretaker_door_requests(id) ON DELETE RESTRICT,
  shown_at TEXT NOT NULL CHECK (julianday(shown_at) IS NOT NULL)
);

CREATE TABLE IF NOT EXISTS caretaker_door_shown_removals (
  request_id TEXT PRIMARY KEY REFERENCES caretaker_door_shown(request_id) ON DELETE RESTRICT,
  removed_by_user_id TEXT NOT NULL CHECK (length(trim(removed_by_user_id)) BETWEEN 1 AND 128),
  removed_at TEXT NOT NULL CHECK (julianday(removed_at) IS NOT NULL)
);

CREATE TABLE IF NOT EXISTS commissioned_pieces (
  keeper_piece_id TEXT PRIMARY KEY REFERENCES keeper_pieces(id) ON DELETE RESTRICT,
  marked_by_user_id TEXT NOT NULL CHECK (length(trim(marked_by_user_id)) BETWEEN 1 AND 128),
  marked_at TEXT NOT NULL CHECK (julianday(marked_at) IS NOT NULL)
);
