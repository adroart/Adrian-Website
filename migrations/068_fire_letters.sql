-- 068: the letter a keeper gets when someone feeds their piece's fire.
--
-- Adrian, 12:01 UTC 23 December 2026 (canon/rulings.md, G70): "You can email
-- the owner when someone feeds it with the easy way to stop it right from the
-- email."
--
-- One row per keeper per piece:
--   * last_sent_at: words are gathered, so a busy evening is one letter and
--     not thirty. A new letter carries only what came after this moment.
--   * stopped_at: they asked, from the letter itself, for no more of these.
--   * stop_token: the random key in the letter's stop link. All it can do is
--     stop or restart these letters, for this one keeper and this one piece.
--
-- Nothing here is shown on any page. Purely additive.

CREATE TABLE IF NOT EXISTS fire_letters (
  public_code TEXT NOT NULL CHECK (length(public_code) = 11 AND substr(public_code, 1, 3) = 'AR-'),
  user_id TEXT NOT NULL CHECK (length(trim(user_id)) BETWEEN 1 AND 128),
  stop_token TEXT NOT NULL UNIQUE CHECK (length(stop_token) BETWEEN 32 AND 64),
  last_sent_at TEXT CHECK (last_sent_at IS NULL OR julianday(last_sent_at) IS NOT NULL),
  stopped_at TEXT CHECK (stopped_at IS NULL OR julianday(stopped_at) IS NOT NULL),
  created_at TEXT NOT NULL CHECK (julianday(created_at) IS NOT NULL),
  PRIMARY KEY (public_code, user_id)
);
