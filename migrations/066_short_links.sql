-- Short links: what the codes engraved in wood open.
-- OWNED BY ADRIAN-WEBSITE. Applied by hand, after review (migrations/README.md):
--   npx wrangler d1 execute adrian-website-preview --remote --file migrations/066_short_links.sql
-- Safe to run twice. Until it is applied, /Q/<code> answers 503 and the
-- directory on /qr lists everything else as before.
--
-- Adrian, 23 December 2026: "we may have to create short links inside of the
-- site and a big QR directory to hold everything properly." A short address
-- needs fewer dots, so the code can be small in the wood. The wood holds only
-- the code; this table says where it leads, and that can change.
--
-- An engraved code is forever, so a row can be pointed elsewhere but never
-- deleted or given another code, and every change of direction is kept.

CREATE TABLE IF NOT EXISTS short_links (
  code TEXT PRIMARY KEY CHECK (
    length(code) = 4 AND code NOT GLOB '*[^A-HJ-NP-Z2-9]*'
  ),
  destination TEXT NOT NULL CHECK (length(destination) BETWEEN 1 AND 300),
  label TEXT NOT NULL CHECK (length(trim(label)) BETWEEN 1 AND 120),
  created_at TEXT NOT NULL CHECK (julianday(created_at) IS NOT NULL),
  updated_at TEXT NOT NULL CHECK (julianday(updated_at) IS NOT NULL)
);

CREATE TABLE IF NOT EXISTS short_link_changes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT NOT NULL REFERENCES short_links(code),
  destination TEXT NOT NULL,
  label TEXT NOT NULL,
  changed_at TEXT NOT NULL
);

CREATE TRIGGER IF NOT EXISTS short_links_never_deleted
BEFORE DELETE ON short_links
BEGIN SELECT RAISE(ABORT, 'short_link_permanent'); END;

CREATE TRIGGER IF NOT EXISTS short_links_code_fixed
BEFORE UPDATE OF code, created_at ON short_links
BEGIN SELECT RAISE(ABORT, 'short_link_permanent'); END;

CREATE TRIGGER IF NOT EXISTS short_links_created
AFTER INSERT ON short_links
BEGIN
  INSERT INTO short_link_changes (code, destination, label, changed_at)
  VALUES (NEW.code, NEW.destination, NEW.label, NEW.created_at);
END;

CREATE TRIGGER IF NOT EXISTS short_links_changed
AFTER UPDATE ON short_links
BEGIN
  INSERT INTO short_link_changes (code, destination, label, changed_at)
  VALUES (NEW.code, NEW.destination, NEW.label, NEW.updated_at);
END;

CREATE TRIGGER IF NOT EXISTS short_link_changes_kept
BEFORE DELETE ON short_link_changes
BEGIN SELECT RAISE(ABORT, 'short_link_history_kept'); END;

CREATE TRIGGER IF NOT EXISTS short_link_changes_fixed
BEFORE UPDATE ON short_link_changes
BEGIN SELECT RAISE(ABORT, 'short_link_history_kept'); END;
