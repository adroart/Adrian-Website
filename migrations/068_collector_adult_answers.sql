-- 068: "Are you 18 or older?" instead of a birthday.
--
-- Showing anything in public needs an adult. Until now the only proof was a
-- whole birth chart (day, time and place), so most people met a wall at the
-- moment they wanted to share. Adrian's project asks it plainly instead
-- (proposed 23 December 2026, Adrian's to overrule), and a birthday stays optional.
--
--   * collector_adult_answers: who said yes, and when. A no is never kept.
--   * collector_adults: the one place that says from which day an account may
--     show things in public. A birthday, where someone gave one, always
--     decides: nobody whose own birthday says otherwise is let in by a yes.
--     adult_everywhere_from is a day later for a birthday, because reading a
--     wall does not know the writer's time zone.
--
-- The guards written by 028, 029 and 042 are recreated to ask that one place;
-- nothing else in them changed.

CREATE TABLE IF NOT EXISTS collector_adult_answers (
  user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  answered_at TEXT NOT NULL CHECK (julianday(answered_at) IS NOT NULL)
);

DROP VIEW IF EXISTS collector_adults;
CREATE VIEW collector_adults AS
SELECT person.id AS user_id,
       CASE WHEN profile.user_id IS NULL THEN date(answer.answered_at)
            WHEN date(profile.birth_date) = profile.birth_date THEN date(profile.birth_date, '+18 years')
       END AS adult_from,
       CASE WHEN profile.user_id IS NULL THEN date(answer.answered_at)
            WHEN date(profile.birth_date) = profile.birth_date THEN date(profile.birth_date, '+18 years', '+1 day')
       END AS adult_everywhere_from
  FROM users person
  LEFT JOIN profiles profile ON profile.user_id = person.id
  LEFT JOIN collector_adult_answers answer ON answer.user_id = person.id;

DROP TRIGGER IF EXISTS collector_adult_person_privacy_insert_guard;
CREATE TRIGGER collector_adult_person_privacy_insert_guard
BEFORE INSERT ON collector_person_privacy
WHEN (
  NEW.share_derived_chart = 1 OR NEW.share_face = 1 OR NEW.share_name = 1
  OR NEW.share_intention = 1 OR NEW.share_business = 1 OR NEW.share_mission = 1
) AND NOT EXISTS (
  SELECT 1 FROM collector_adults adult
   WHERE adult.user_id = NEW.user_id AND adult.adult_from <= date(NEW.updated_at)
)
BEGIN
  SELECT RAISE(ABORT, 'adult status is required for publicity');
END;

DROP TRIGGER IF EXISTS collector_adult_person_privacy_update_guard;
CREATE TRIGGER collector_adult_person_privacy_update_guard
BEFORE UPDATE ON collector_person_privacy
WHEN (
  NEW.share_derived_chart = 1 OR NEW.share_face = 1 OR NEW.share_name = 1
  OR NEW.share_intention = 1 OR NEW.share_business = 1 OR NEW.share_mission = 1
) AND NOT EXISTS (
  SELECT 1 FROM collector_adults adult
   WHERE adult.user_id = NEW.user_id AND adult.adult_from <= date(NEW.updated_at)
)
BEGIN
  SELECT RAISE(ABORT, 'adult status is required for publicity');
END;

DROP TRIGGER IF EXISTS collector_adult_piece_privacy_insert_guard;
CREATE TRIGGER collector_adult_piece_privacy_insert_guard
BEFORE INSERT ON collector_piece_privacy
WHEN NEW.share_city = 1 AND NOT EXISTS (
  SELECT 1 FROM collector_adults adult
   WHERE adult.user_id = NEW.user_id AND adult.adult_from <= date(NEW.updated_at)
)
BEGIN
  SELECT RAISE(ABORT, 'adult status is required for publicity');
END;

DROP TRIGGER IF EXISTS collector_adult_piece_privacy_update_guard;
CREATE TRIGGER collector_adult_piece_privacy_update_guard
BEFORE UPDATE ON collector_piece_privacy
WHEN NEW.share_city = 1 AND NOT EXISTS (
  SELECT 1 FROM collector_adults adult
   WHERE adult.user_id = NEW.user_id AND adult.adult_from <= date(NEW.updated_at)
)
BEGIN
  SELECT RAISE(ABORT, 'adult status is required for publicity');
END;

DROP TRIGGER IF EXISTS collector_dreams_insert_current_keeper;
CREATE TRIGGER collector_dreams_insert_current_keeper
BEFORE INSERT ON collector_dreams BEGIN
  SELECT RAISE(ABORT, 'dream requires current keeper') WHERE NOT EXISTS (
    SELECT 1 FROM keeper_pieces piece
     WHERE piece.id = NEW.keeper_piece_id
       AND piece.keeper_user_id = NEW.author_user_id
       AND piece.claimed_at IS NOT NULL
       AND piece.released_at IS NULL
       AND piece.plate_status NOT IN ('void', 'superseded')
  );
  SELECT RAISE(ABORT, 'public dream requires established adult') WHERE NEW.visibility IN ('anonymous', 'attributed')
    AND NOT EXISTS (
      SELECT 1 FROM users person
      JOIN collector_adults adult ON adult.user_id = person.id
       WHERE person.auth_user_id = NEW.author_user_id
         AND adult.adult_from <= date(NEW.created_at)
    );
  SELECT RAISE(ABORT, 'attributed dream requires name consent') WHERE NEW.visibility = 'attributed'
    AND NOT EXISTS (
      SELECT 1 FROM users person
      JOIN collector_person_privacy privacy ON privacy.user_id = person.id
       WHERE person.auth_user_id = NEW.author_user_id
         AND privacy.share_name = 1
    );
END;

DROP TRIGGER IF EXISTS collector_dreams_update_current_keeper;
CREATE TRIGGER collector_dreams_update_current_keeper
BEFORE UPDATE ON collector_dreams
WHEN NEW.archived_at IS OLD.archived_at
BEGIN
  SELECT RAISE(ABORT, 'dream change requires current keeper') WHERE NOT EXISTS (
    SELECT 1 FROM keeper_pieces piece
     WHERE piece.id = OLD.keeper_piece_id
       AND piece.keeper_user_id = OLD.author_user_id
       AND piece.claimed_at IS NOT NULL
       AND piece.released_at IS NULL
       AND piece.plate_status NOT IN ('void', 'superseded')
  ) AND NOT (
    OLD.public_revoked_at IS NULL AND NEW.public_revoked_at IS NOT NULL
    AND NEW.body = OLD.body AND NEW.scope = OLD.scope
    AND NEW.public_shared_at IS OLD.public_shared_at
    AND NEW.fulfilled_at IS OLD.fulfilled_at
    AND NEW.archived_at IS OLD.archived_at
  );
  SELECT RAISE(ABORT, 'public dream requires established adult') WHERE NEW.visibility IN ('anonymous', 'attributed')
    AND NOT EXISTS (
      SELECT 1 FROM users person
      JOIN collector_adults adult ON adult.user_id = person.id
       WHERE person.auth_user_id = OLD.author_user_id
         AND adult.adult_from <= date(NEW.updated_at)
    )
    AND NOT (
      OLD.public_revoked_at IS NULL AND NEW.public_revoked_at IS NOT NULL
      AND NEW.body = OLD.body AND NEW.scope = OLD.scope
      AND NEW.public_shared_at IS OLD.public_shared_at
    );
  SELECT RAISE(ABORT, 'attributed dream requires name consent') WHERE NEW.visibility = 'attributed'
    AND NOT EXISTS (
      SELECT 1 FROM users person
      JOIN collector_person_privacy privacy ON privacy.user_id = person.id
       WHERE person.auth_user_id = OLD.author_user_id
         AND privacy.share_name = 1
    );
END;
