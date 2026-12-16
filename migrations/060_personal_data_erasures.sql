-- Erasing what a person sent (canon/system-audit.md finding 9).
--
-- A door request forbids every change to its name, email, story and
-- photographs, and every delete (migrations 057 and 059). An inquiry
-- (migration 058) keeps a name, an email and what was written for good. So
-- when someone asks Adrian to remove what they sent, it could not be done
-- without dropping triggers by hand.
--
-- This migration adds the one honest path:
--   1. personal_data_erasures: an append only record that an erasure happened,
--      who did it and why. It never holds the erased words.
--   2. The two "kept as it was sent" triggers now let a change through only
--      for a request that already has its erasure row. The studio writes the
--      erasure row and blanks the personal fields in one transaction.
--
-- Rows are never deleted, so counts, statuses and links to a reconnection or a
-- welcome stay true. An invitation already made for that email is part of the
-- ownership record and is not touched here; revoke it on the invitations
-- screen if the person wants that too.
--
-- Applied by hand, preview first. Every statement is safe to run twice.

CREATE TABLE IF NOT EXISTS personal_data_erasures (
  id TEXT PRIMARY KEY CHECK (substr(id, 1, 4) = 'pde-' AND length(id) BETWEEN 5 AND 64),
  target_kind TEXT NOT NULL CHECK (target_kind IN ('door_request', 'inquiry')),
  target_id TEXT NOT NULL CHECK (length(trim(target_id)) BETWEEN 1 AND 128),
  reason TEXT NOT NULL CHECK (length(trim(reason)) BETWEEN 1 AND 500),
  erased_by_user_id TEXT NOT NULL CHECK (length(trim(erased_by_user_id)) BETWEEN 1 AND 128),
  erased_at TEXT NOT NULL CHECK (erased_at GLOB '????-??-??T??:??:??*Z' AND julianday(erased_at) IS NOT NULL),
  UNIQUE (target_kind, target_id)
);

CREATE TRIGGER IF NOT EXISTS personal_data_erasures_no_update
BEFORE UPDATE ON personal_data_erasures
BEGIN
  SELECT RAISE(ABORT, 'an erasure record is permanent');
END;

CREATE TRIGGER IF NOT EXISTS personal_data_erasures_no_delete
BEFORE DELETE ON personal_data_erasures
BEGIN
  SELECT RAISE(ABORT, 'an erasure record is permanent');
END;

DROP TRIGGER IF EXISTS caretaker_door_requests_identity_immutable;
CREATE TRIGGER caretaker_door_requests_identity_immutable
BEFORE UPDATE OF id, artwork_id, requester_name, requester_email, came_when,
  came_where, story, photo_reference, photo_content_type, sender_fingerprint, created_at
ON caretaker_door_requests
WHEN NOT EXISTS (
  SELECT 1 FROM personal_data_erasures erasure
   WHERE erasure.target_kind = 'door_request' AND erasure.target_id = OLD.id
) OR NEW.id <> OLD.id OR NEW.artwork_id <> OLD.artwork_id OR NEW.created_at <> OLD.created_at
BEGIN
  SELECT RAISE(ABORT, 'a door request is kept as it was sent');
END;

DROP TRIGGER IF EXISTS caretaker_door_request_details_immutable;
CREATE TRIGGER caretaker_door_request_details_immutable
BEFORE UPDATE ON caretaker_door_request_details
WHEN NOT EXISTS (
  SELECT 1 FROM personal_data_erasures erasure
   WHERE erasure.target_kind = 'door_request' AND erasure.target_id = OLD.request_id
) OR NEW.request_id <> OLD.request_id
BEGIN
  SELECT RAISE(ABORT, 'a door request is kept as it was sent');
END;
