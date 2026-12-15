-- Physical originals: one row per real object the studio has counted.
--
-- The catalogue (data/mockData.ts) describes designs and sizes. It cannot say
-- whether a particular object exists, where it is, or that it just sold, and a
-- sale there needs a deploy. This table is that missing layer (plan item B1a,
-- todo/plans/rebuild/v2-next.md). Public pages read it at runtime through
-- GET /api/originals and never claim "available" without a row here.
--
-- Only Adrian writes it, from the studio (/admin/stock). Notes and who confirmed
-- a count stay private; the public projection carries artwork, size, status and
-- an approved dispatch region only.

CREATE TABLE IF NOT EXISTS physical_originals (
  id TEXT PRIMARY KEY,                                  -- opaque, e.g. po_<random>
  artwork_id TEXT NOT NULL,                             -- catalogue id, e.g. UL-102
  size TEXT NOT NULL,                                   -- matches a catalogue size label, e.g. '90 cm'
  status TEXT NOT NULL CHECK (status IN ('available', 'reserved', 'collected', 'withdrawn')),
  dispatch_region TEXT,                                 -- public, optional: 'Bali', 'California'
  note TEXT NOT NULL DEFAULT '',                        -- private
  confirmed_at INTEGER NOT NULL DEFAULT (unixepoch()),  -- when Adrian last confirmed it
  confirmed_by TEXT NOT NULL DEFAULT '',                -- private
  created_at INTEGER NOT NULL DEFAULT (unixepoch()),
  updated_at INTEGER NOT NULL DEFAULT (unixepoch())
);

CREATE INDEX IF NOT EXISTS physical_originals_artwork ON physical_originals (artwork_id, size);
