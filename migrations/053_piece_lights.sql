-- The light inside a piece, one row per lit piece, keyed by its plate code.
-- The light's own software writes every column except hidden_at. hidden_at is
-- set here, by the keeper, to keep the light off the public record; that
-- software never touches it. Readers treat a missing table as "no light".
CREATE TABLE IF NOT EXISTS piece_lights (
  public_code TEXT PRIMARY KEY,
  look_name   TEXT NOT NULL,
  colors      TEXT NOT NULL DEFAULT '[]',   -- JSON array of 1 to 6 '#rrggbb'
  updated_at  INTEGER NOT NULL,             -- unix milliseconds, written by the light's software
  hidden_at   INTEGER                        -- unix milliseconds; set when the keeper hides it
);
