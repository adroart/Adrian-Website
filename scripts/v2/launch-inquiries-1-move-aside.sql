-- Launch day, only when `npm run db:preflight -- adrian-website` says
-- 058_inquiries.sql is a "clash". Read launch-inquiries-carry-over.md first.
--
-- The live site may have its own `inquiries` table (main, 056_inquiries.sql).
-- This moves it aside whole. No row is changed or lost.
ALTER TABLE inquiries RENAME TO inquiries_before_v2;
