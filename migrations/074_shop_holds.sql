-- One buyer at a time for a piece that already exists.
--
-- While a buyer is on the payment page, the counted original they are paying
-- for (physical_originals, migration 053) is held for them here. A hold ends by
-- itself at expires_at, so an abandoned checkout never locks a piece for good.
-- The original's own status changes only when the payment page is completed.
--
-- Additive. Until it is applied, checkout refuses pieces that already exist and
-- made-to-order pieces are unaffected.

CREATE TABLE IF NOT EXISTS shop_holds (
  original_id TEXT PRIMARY KEY REFERENCES physical_originals(id) ON DELETE CASCADE,
  token TEXT NOT NULL,           -- one per checkout, carried in the Stripe session's metadata
  session_id TEXT,               -- the Stripe checkout session, once it exists
  expires_at INTEGER NOT NULL    -- unix seconds
);

CREATE INDEX IF NOT EXISTS shop_holds_token ON shop_holds (token);
CREATE INDEX IF NOT EXISTS shop_holds_session ON shop_holds (session_id);
