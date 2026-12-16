-- The door, reworked after Adrian's notes of 16 December 2026: "They'll have to
-- put their own piece into there and it will guide them through the onboarding
-- process. It will make it registered... most likely won't be one of these
-- squares that are in the store already. They will be new things."
--
-- 1. caretaker_door_request_details: what they told Adrian about a piece that
--    may not be in the catalogue at all (what they call it, its size, the city
--    it lives in, more photographs). A request for a piece outside the
--    catalogue carries artwork_id 'unknown' in caretaker_door_requests.
-- 2. caretaker_door_welcomes: Adrian's yes. One press registers the original
--    (a new registry artwork when it is not in the catalogue), makes the
--    invitation for their email and sends the letter. Their own acceptance of
--    that letter is what binds it to them, through the existing invitation path.
--
-- Additive only, every statement IF NOT EXISTS. Applied by hand, preview first.

CREATE TABLE IF NOT EXISTS caretaker_door_request_details (
  request_id TEXT PRIMARY KEY REFERENCES caretaker_door_requests(id) ON DELETE RESTRICT,
  piece_title TEXT CHECK (piece_title IS NULL OR length(trim(piece_title)) BETWEEN 1 AND 200),
  piece_size TEXT CHECK (piece_size IS NULL OR length(trim(piece_size)) BETWEEN 1 AND 200),
  lives_city TEXT CHECK (lives_city IS NULL OR length(trim(lives_city)) BETWEEN 1 AND 200),
  -- JSON array of further private photographs, each door/{sha256}.{ext}
  extra_photo_refs TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(extra_photo_refs) AND json_type(extra_photo_refs) = 'array'),
  created_at TEXT NOT NULL CHECK (created_at GLOB '????-??-??T??:??:??*Z')
);

CREATE TRIGGER IF NOT EXISTS caretaker_door_request_details_immutable
BEFORE UPDATE ON caretaker_door_request_details
BEGIN
  SELECT RAISE(ABORT, 'a door request is kept as it was sent');
END;

CREATE TRIGGER IF NOT EXISTS caretaker_door_request_details_no_delete
BEFORE DELETE ON caretaker_door_request_details
BEGIN
  SELECT RAISE(ABORT, 'door requests may not be deleted');
END;

CREATE TABLE IF NOT EXISTS caretaker_door_welcomes (
  request_id TEXT PRIMARY KEY REFERENCES caretaker_door_requests(id) ON DELETE RESTRICT,
  artwork_id TEXT NOT NULL CHECK (length(trim(artwork_id)) BETWEEN 1 AND 64),
  keeper_piece_id TEXT NOT NULL REFERENCES keeper_pieces(id) ON DELETE RESTRICT,
  invitation_id TEXT REFERENCES artwork_invitations(id) ON DELETE RESTRICT,
  created_by_user_id TEXT NOT NULL CHECK (length(trim(created_by_user_id)) BETWEEN 1 AND 128),
  created_at TEXT NOT NULL CHECK (created_at GLOB '????-??-??T??:??:??*Z')
);

CREATE TRIGGER IF NOT EXISTS caretaker_door_welcomes_no_delete
BEFORE DELETE ON caretaker_door_welcomes
BEGIN
  SELECT RAISE(ABORT, 'a welcome may not be deleted');
END;
