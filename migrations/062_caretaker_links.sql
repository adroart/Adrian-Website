-- A caretaker's links: who they are, for the people their piece moves.
-- OWNED BY ADRIAN-WEBSITE. Applied by hand, after review (migrations/README.md):
--   npx wrangler d1 execute adrian-website-preview --remote --file migrations/062_caretaker_links.sql
-- Every statement is safe to run twice. Until it is applied the links API
-- answers 503 links_unavailable and the dreams wall shows signatures without
-- links; nothing else changes.
--
-- The words are already locked (todo/plans/collector-screen-wording.md, "Your
-- links"): "For the people your piece moves, so they can find who holds it."
-- "Add a social link · Instagram · X · Facebook · and more", and on "What
-- shows": "Your links and your work are separate ticks", off until ticked.
-- Adrian, 16 December 2026: the dreams wall is "a place that people can
-- connect. They can share who they are. If they choose to, they can have their
-- Instagram... Interconnecting people together."
--
-- The shape, and why:
--   * One row per link, in the caretaker's own order, at most eight. A link is
--     an https address; a social link is stored as its full address, never a
--     bare handle, so what shows is exactly what was checked.
--   * Two short lines of their own (about, open_to) travel with the links.
--   * Showing them is its own tick (collector_person_link_sharing), off until
--     ticked, separate from the name. On the dreams wall a link shows only
--     under a dream its writer signed (name shown by their choice), never on
--     an unsigned dream and never on a garden answer, which carries no name.
--   * Keyed by the account (users.auth_user_id), like the dream's author, so
--     it follows the person, not one piece.

CREATE TABLE IF NOT EXISTS collector_person_links (
  id TEXT PRIMARY KEY CHECK (
    typeof(id) = 'text' AND substr(id, 1, 4) = 'cpl-' AND length(id) BETWEEN 5 AND 128
  ),
  auth_user_id TEXT NOT NULL CHECK (length(trim(auth_user_id)) BETWEEN 1 AND 128),
  position INTEGER NOT NULL CHECK (position BETWEEN 0 AND 7),
  kind TEXT NOT NULL CHECK (kind IN ('website', 'instagram', 'x', 'facebook', 'tiktok', 'youtube', 'other')),
  url TEXT NOT NULL CHECK (
    length(url) BETWEEN 12 AND 300 AND substr(url, 1, 8) = 'https://'
  ),
  created_at TEXT NOT NULL CHECK (julianday(created_at) IS NOT NULL),
  UNIQUE (auth_user_id, position)
);

CREATE INDEX IF NOT EXISTS collector_person_links_person
  ON collector_person_links(auth_user_id, position);

CREATE TABLE IF NOT EXISTS collector_person_link_sharing (
  auth_user_id TEXT PRIMARY KEY CHECK (length(trim(auth_user_id)) BETWEEN 1 AND 128),
  share_links INTEGER NOT NULL DEFAULT 0 CHECK (share_links IN (0, 1)),
  -- Two short lines in their own words, shown beside the links under the same
  -- tick: what they do, and what they are open to (Adrian's round 8 trial,
  -- "Dreams and people", which he chose for the desktop on 16 December).
  about TEXT CHECK (about IS NULL OR length(about) BETWEEN 1 AND 160),
  open_to TEXT CHECK (open_to IS NULL OR length(open_to) BETWEEN 1 AND 160),
  -- Their own tag, "@name", shown wherever they write (a piece's wall, a
  -- signed dream). Lower case letters, digits, dot and underscore.
  tag TEXT UNIQUE CHECK (
    tag IS NULL OR (length(tag) BETWEEN 2 AND 30 AND tag NOT GLOB '*[^a-z0-9._]*')
  ),
  updated_at TEXT NOT NULL CHECK (julianday(updated_at) IS NOT NULL)
);
