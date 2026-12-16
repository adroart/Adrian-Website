-- Bringing in the people who bought long ago (canon/why/totality.md 8.3,
-- tickets G2 and G3).
--
-- 1. artwork_invitation_letters: the studio's letter that carries a personal
--    link to an invitation. One row per invitation. The link's secret is never
--    stored here: it exists only in the request that made the invitation and
--    in the email itself. The row records only whether the letter went out.
--    Accepted or lapsed is read from the invitation, never copied here.
--
-- 2. caretaker_door_requests: the public door for pieces Adrian has lost track
--    of ("Do you live with one of these?"). A request is private to Adrian and
--    registers nothing. He opens a reconnection from it, or sets it aside.
--    The photograph lives in the private registry bucket (never the public
--    media bucket), content addressed at door/{sha256}.{ext}.
--
-- Applied by hand, like 053 to 055. Additive only: no existing table changes.

CREATE TABLE IF NOT EXISTS artwork_invitation_letters (
  invitation_id TEXT PRIMARY KEY
    REFERENCES artwork_invitations(id) ON DELETE RESTRICT,
  -- the letter wording that was sent, so a later rewrite never relabels an old send
  letter_version TEXT NOT NULL CHECK (length(trim(letter_version)) BETWEEN 1 AND 64),
  delivery_status TEXT NOT NULL CHECK (
    delivery_status IN ('sent', 'failed', 'not_configured')
  ),
  delivery_attempts INTEGER NOT NULL DEFAULT 1 CHECK (delivery_attempts >= 1),
  delivery_error TEXT CHECK (delivery_error IS NULL OR length(delivery_error) <= 500),
  provider_message_id TEXT CHECK (
    provider_message_id IS NULL OR length(provider_message_id) <= 200
  ),
  created_by_user_id TEXT NOT NULL CHECK (
    length(trim(created_by_user_id)) BETWEEN 1 AND 128
  ),
  created_at TEXT NOT NULL CHECK (
    created_at GLOB '????-??-??T??:??:??*Z' AND julianday(created_at) IS NOT NULL
  ),
  sent_at TEXT CHECK (
    sent_at IS NULL OR (sent_at GLOB '????-??-??T??:??:??*Z' AND julianday(sent_at) IS NOT NULL)
  ),
  CHECK ((delivery_status = 'sent') = (sent_at IS NOT NULL))
);

CREATE TRIGGER IF NOT EXISTS artwork_invitation_letters_no_delete
BEFORE DELETE ON artwork_invitation_letters
BEGIN
  SELECT RAISE(ABORT, 'invitation letters may not be deleted');
END;

CREATE TABLE IF NOT EXISTS caretaker_door_requests (
  id TEXT PRIMARY KEY CHECK (
    length(id) = 39 AND substr(id, 1, 3) = 'dr-'
    AND substr(id, 4) NOT GLOB '*[^0-9a-f-]*'
  ),
  -- the catalogue work they chose by its photograph (data/mockData.ts id)
  artwork_id TEXT NOT NULL CHECK (length(trim(artwork_id)) BETWEEN 1 AND 64),
  requester_name TEXT NOT NULL CHECK (length(trim(requester_name)) BETWEEN 1 AND 200),
  requester_email TEXT NOT NULL CHECK (
    length(trim(requester_email)) BETWEEN 3 AND 254
    AND requester_email = lower(trim(requester_email))
  ),
  came_when TEXT CHECK (came_when IS NULL OR length(trim(came_when)) BETWEEN 1 AND 200),
  came_where TEXT CHECK (came_where IS NULL OR length(trim(came_where)) BETWEEN 1 AND 200),
  story TEXT CHECK (story IS NULL OR length(trim(story)) BETWEEN 1 AND 4000),
  photo_reference TEXT CHECK (
    photo_reference IS NULL OR (photo_reference GLOB 'door/*' AND length(photo_reference) <= 200)
  ),
  photo_content_type TEXT CHECK (
    photo_content_type IS NULL OR photo_content_type IN ('image/jpeg', 'image/png', 'image/webp')
  ),
  status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'opened', 'set_aside')),
  reconnection_case_id TEXT REFERENCES artist_reconnection_cases(id) ON DELETE RESTRICT,
  -- a salted hash of the sender's address, to slow repeat sends; never shown
  sender_fingerprint TEXT NOT NULL CHECK (length(sender_fingerprint) = 64),
  created_at TEXT NOT NULL CHECK (
    created_at GLOB '????-??-??T??:??:??*Z' AND julianday(created_at) IS NOT NULL
  ),
  updated_at TEXT NOT NULL CHECK (
    updated_at GLOB '????-??-??T??:??:??*Z' AND julianday(updated_at) IS NOT NULL
  ),
  CHECK ((photo_reference IS NULL) = (photo_content_type IS NULL)),
  CHECK ((status = 'opened') = (reconnection_case_id IS NOT NULL))
);

CREATE INDEX IF NOT EXISTS idx_caretaker_door_requests_status_time
  ON caretaker_door_requests(status, created_at DESC, id);
CREATE INDEX IF NOT EXISTS idx_caretaker_door_requests_sender_time
  ON caretaker_door_requests(sender_fingerprint, created_at);

CREATE TRIGGER IF NOT EXISTS caretaker_door_requests_identity_immutable
BEFORE UPDATE OF id, artwork_id, requester_name, requester_email, came_when,
  came_where, story, photo_reference, photo_content_type, sender_fingerprint, created_at
ON caretaker_door_requests
BEGIN
  SELECT RAISE(ABORT, 'a door request is kept as it was sent');
END;

CREATE TRIGGER IF NOT EXISTS caretaker_door_requests_no_delete
BEFORE DELETE ON caretaker_door_requests
BEGIN
  SELECT RAISE(ABORT, 'door requests may not be deleted');
END;
