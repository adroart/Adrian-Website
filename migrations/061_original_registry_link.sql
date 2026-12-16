-- Stock meets the registry (canon/system-audit.md, finding 6).
--
-- physical_originals (053) says which real objects Adrian has counted.
-- keeper_pieces says which pieces are registered to a caretaker. Until now the
-- two never met, so a piece could be registered to its caretaker while the
-- public page still read "Original available now" from a stale stock row.
--
-- One optional column: the registered piece this counted object became. Adrian
-- sets it on the studio stock screen when he says which original went (a sale
-- records the artwork and its number, not the size, so he picks). At most one
-- counted original per registered piece.
--
-- NOT safe to run twice: SQLite has no ADD COLUMN IF NOT EXISTS. A second run
-- stops at the first statement with "duplicate column name" and changes nothing.

ALTER TABLE physical_originals ADD COLUMN keeper_piece_id TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS physical_originals_keeper_piece
  ON physical_originals (keeper_piece_id) WHERE keeper_piece_id IS NOT NULL;
