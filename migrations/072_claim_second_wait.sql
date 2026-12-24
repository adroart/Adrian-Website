-- When a keeper stays silent, Adrian is asked before a piece passes, and the
-- letters about a claim can be answered with one tap.
-- OWNED BY ADRIAN-WEBSITE. Applied by hand, after review (migrations/README.md):
--   npx wrangler d1 execute adrian-website-preview --remote --file migrations/072_claim_second_wait.sql
-- Every statement is safe to run twice. Nothing reads these tables while
-- LAUNCH_FLAGS.pieceIsKey is false.
--
-- Adrian, 24 December 2026 (canon/rulings.md G75): thirty silent days bring the
-- request to Adrian; thirty more without an answer pass the piece by itself.
--
--   * claim_second_waits: when Adrian was asked, and asked again. Written only
--     after the letter went out, and gone if the keeper opens the piece.
--   * claim_answer_links: the links in those letters, kept only as a hash. A
--     link works while its question is open, and never after.

CREATE TABLE IF NOT EXISTS claim_second_waits (
  window_id TEXT PRIMARY KEY REFERENCES claim_silence_windows(id),
  asked_at TEXT NOT NULL CHECK (julianday(asked_at) IS NOT NULL),
  reminded_at TEXT CHECK (reminded_at IS NULL OR julianday(reminded_at) > julianday(asked_at))
);

CREATE TABLE IF NOT EXISTS claim_answer_links (
  token_hash TEXT PRIMARY KEY CHECK (length(token_hash) = 64),
  window_id TEXT NOT NULL REFERENCES claim_silence_windows(id),
  answers_for TEXT NOT NULL CHECK (answers_for IN ('keeper', 'adrian')),
  user_id TEXT REFERENCES user(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL CHECK (julianday(created_at) IS NOT NULL),
  CHECK ((answers_for = 'keeper') = (user_id IS NOT NULL))
);

CREATE INDEX IF NOT EXISTS claim_answer_links_window ON claim_answer_links(window_id);
