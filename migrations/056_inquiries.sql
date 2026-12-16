-- Every inquiry is kept in the database as well as emailed, so a failed email
-- never loses a request. Applied to production by hand, after review, like 053
-- to 055. Safe to run twice, and /api/inquire behaves exactly as before while
-- this file is not applied.
--
-- email_status is 'pending' from the moment the row is stored, then 'sent' or
-- 'failed' once the email has been tried ('skipped' is for rows added by hand).
CREATE TABLE IF NOT EXISTS inquiries (
  id                 TEXT PRIMARY KEY,
  created_at         INTEGER NOT NULL,
  kind               TEXT NOT NULL,
  name               TEXT,
  email              TEXT,
  message            TEXT,
  piece_id           TEXT,
  piece_title        TEXT,
  piece_size         TEXT,
  piece_options      TEXT,
  piece_price        TEXT,
  piece_availability TEXT,
  details            TEXT,
  budget             TEXT,
  location           TEXT,
  email_status       TEXT,
  email_error        TEXT
);

CREATE INDEX IF NOT EXISTS idx_inquiries_created_at ON inquiries (created_at);
