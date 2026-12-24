-- A keeper's backup email, and the words a giver seals into a piece.
-- OWNED BY ADRIAN-WEBSITE. Applied by hand, after review (migrations/README.md):
--   npx wrangler d1 execute adrian-website-preview --remote --file migrations/069_keeper_backup_email.sql
-- Every statement is safe to run twice. Nothing reads these tables while
-- LAUNCH_FLAGS.pieceIsKey is false.
--
-- Adrian, 23 December 2026: "How important it is to use your backup email to
-- stop it from getting stolen even if someone else gets the code."
--
--   * keeper_backup_emails: one address for each account. It counts only once
--     its owner said yes from that inbox (confirmed_at), so a mistyped address
--     never receives a letter about someone's piece.
--   * keeper_backup_links: the one-tap links sent to it, kept only as a hash.
--   * piece_gift_words: what a giver leaves in a piece nobody keeps yet, opened
--     by the first keeper. One set of words for each piece.

CREATE TABLE IF NOT EXISTS keeper_backup_emails (
  user_id TEXT PRIMARY KEY REFERENCES user(id) ON DELETE CASCADE,
  email TEXT NOT NULL CHECK (length(email) BETWEEN 5 AND 254 AND email = lower(trim(email))),
  confirmed_at TEXT CHECK (confirmed_at IS NULL OR julianday(confirmed_at) IS NOT NULL),
  created_at TEXT NOT NULL CHECK (julianday(created_at) IS NOT NULL)
);

CREATE INDEX IF NOT EXISTS keeper_backup_emails_address ON keeper_backup_emails(email);

CREATE TABLE IF NOT EXISTS keeper_backup_links (
  token_hash TEXT PRIMARY KEY CHECK (length(token_hash) = 64),
  user_id TEXT NOT NULL REFERENCES user(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  purpose TEXT NOT NULL CHECK (purpose IN ('confirm', 'refuse', 'recover')),
  window_id TEXT REFERENCES claim_silence_windows(id),
  created_at TEXT NOT NULL CHECK (julianday(created_at) IS NOT NULL),
  expires_at TEXT NOT NULL CHECK (julianday(expires_at) IS NOT NULL),
  used_at TEXT CHECK (used_at IS NULL OR julianday(used_at) IS NOT NULL),
  CHECK ((purpose = 'refuse') = (window_id IS NOT NULL))
);

CREATE INDEX IF NOT EXISTS keeper_backup_links_recent ON keeper_backup_links(user_id, purpose, created_at);

CREATE TABLE IF NOT EXISTS piece_gift_words (
  keeper_piece_id TEXT PRIMARY KEY REFERENCES keeper_pieces(id),
  body TEXT NOT NULL CHECK (length(body) BETWEEN 1 AND 2000),
  created_at TEXT NOT NULL CHECK (julianday(created_at) IS NOT NULL)
);

-- Handing a piece over in person: the keeper's own yes, given before the next
-- person scans. It closes by itself, and is used up once.
CREATE TABLE IF NOT EXISTS piece_hand_overs (
  keeper_piece_id TEXT PRIMARY KEY REFERENCES keeper_pieces(id),
  keeper_user_id TEXT NOT NULL REFERENCES user(id) ON DELETE CASCADE,
  opened_at TEXT NOT NULL CHECK (julianday(opened_at) IS NOT NULL),
  closes_at TEXT NOT NULL CHECK (julianday(closes_at) > julianday(opened_at))
);

-- A keeper who opened their piece while someone was asking for it is still
-- there: the thirty silent days begin again from that day, with one more letter.
CREATE TABLE IF NOT EXISTS claim_silence_seen (
  window_id TEXT PRIMARY KEY REFERENCES claim_silence_windows(id),
  seen_at TEXT NOT NULL CHECK (julianday(seen_at) IS NOT NULL),
  reminded_at TEXT CHECK (reminded_at IS NULL OR julianday(reminded_at) IS NOT NULL)
);
