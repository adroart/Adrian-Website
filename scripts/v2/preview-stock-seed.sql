-- Stock rows Adrian has confirmed in words, for the PREVIEW database only
-- (adrian-website-preview). Never run against production. Notes are private
-- and never leave /api/admin/originals.
--
-- 16 December 2026, Adrian: "The Doorways piece is in a shop in Canggu. I still own it."
INSERT OR IGNORE INTO physical_originals (id, artwork_id, size, status, dispatch_region, note, confirmed_by)
VALUES ('po_ul102_90_canggu', 'UL-102', '90 cm', 'available', 'Bali',
        'On show at a shop in Canggu. Owned by Adrian. Confirmed in the project thread, 16 December 2026.', 'Adrian');
