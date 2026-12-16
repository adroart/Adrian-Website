-- Inquiries: every commission and purchase request, kept as a row (backlog P4).
--
-- Until now an inquiry was only an email; if the email failed or was lost, so
-- was the request. Each POST to /api/inquire now writes one row first, then
-- sends the same email as before. Private: nothing here is ever served to a
-- public page. Only the studio reads it.
--
-- door: which way in ('original' a purchase, 'spaces', 'personal', 'viewing',
-- 'inquire' the old single form). availability_at_submit is what the studio's
-- own count said at the moment of sending, rechecked on the server, never what
-- the visitor's page claimed.

CREATE TABLE IF NOT EXISTS inquiries (
  id TEXT PRIMARY KEY,                                 -- inq_<random>
  door TEXT NOT NULL CHECK (door IN ('original', 'spaces', 'personal', 'viewing', 'inquire')),
  work_id TEXT,                                        -- catalogue id, when the inquiry names a work
  size TEXT,
  original_id TEXT,                                    -- physical_originals.id, when one was available
  answers_json TEXT NOT NULL DEFAULT '{}',             -- the conversation: vision, location, timing, budget
  held_json TEXT NOT NULL DEFAULT '[]',                -- the visitor's saved works, when the tray exists
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'replied', 'closed')),
  availability_at_submit TEXT,                         -- 'available' or 'confirm availability'
  emailed INTEGER NOT NULL DEFAULT 0,                  -- 1 once the studio email went out
  created_at INTEGER NOT NULL DEFAULT (unixepoch())
);

CREATE INDEX IF NOT EXISTS inquiries_status ON inquiries (status, created_at);
CREATE INDEX IF NOT EXISTS inquiries_work ON inquiries (work_id);
