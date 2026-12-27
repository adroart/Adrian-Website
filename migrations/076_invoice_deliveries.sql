-- What happens to a piece after its invoice is paid: on its way, arrived, or
-- arrived damaged. One row per invoice, made the first time the studio says
-- something about the delivery.
--
-- The buyer reads it on the invoice page they already have, and can say there
-- that the piece arrived, or that it arrived damaged. Private: it is read only
-- through the invoice's own link and in the studio, never on a public page.
--
-- `insurance` records that shipping insurance was offered and what the buyer
-- chose (canon/rulings.md S15). Empty means nobody has written it down yet.
--
-- Additive and safe to run twice. Until it is applied, invoices read exactly as
-- before and the studio's delivery form says it is not open yet.

CREATE TABLE IF NOT EXISTS invoice_deliveries (
  invoice_id INTEGER PRIMARY KEY REFERENCES invoices(id) ON DELETE RESTRICT,
  carrier TEXT NOT NULL DEFAULT '',
  tracking_number TEXT NOT NULL DEFAULT '',
  tracking_url TEXT NOT NULL DEFAULT '',
  insurance TEXT NOT NULL DEFAULT '' CHECK (insurance IN ('', 'insured', 'declined')),
  sent_at INTEGER,
  arrived_at INTEGER,
  damaged_at INTEGER,
  damage_note TEXT NOT NULL DEFAULT '',
  updated_at INTEGER NOT NULL DEFAULT (unixepoch()),
  CHECK (sent_at IS NOT NULL OR (arrived_at IS NULL AND damaged_at IS NULL))
);
