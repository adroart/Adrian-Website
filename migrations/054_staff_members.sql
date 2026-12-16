-- One staff list shared by the artist's sites. A row counts only while
-- removed_at IS NULL. Apply by hand; safe to run twice.
CREATE TABLE IF NOT EXISTS staff_members (email TEXT PRIMARY KEY, role TEXT NOT NULL CHECK (role IN ('admin','worker')), added_by TEXT, added_at INTEGER NOT NULL, removed_at INTEGER);
