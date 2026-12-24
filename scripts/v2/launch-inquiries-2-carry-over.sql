-- Launch day, after `wrangler d1 migrations apply`, and only when
-- launch-inquiries-1-move-aside.sql was run. Copies the requests the live site
-- kept into the table version 2 reads, so they show at /admin/inquiries.
-- Safe to run twice: a request already carried over is left as it is.
INSERT INTO inquiries (id, door, work_id, size, answers_json, name, email, status, emailed, created_at)
SELECT
  'inq_' || replace(lower(id), '-', ''),
  CASE kind WHEN 'purchase' THEN 'original' ELSE 'inquire' END,
  piece_id,
  piece_size,
  json_patch('{}', json_object(
    'vision', message,
    'budget', budget,
    'location', location,
    'commissionType', CASE WHEN json_valid(details) THEN json_extract(details, '$.commissionType') END,
    'timeline', CASE WHEN json_valid(details) THEN json_extract(details, '$.timeline') END,
    'referral', CASE WHEN json_valid(details) THEN json_extract(details, '$.referral') END,
    'purchaseAddOns', piece_options
  )),
  coalesce(name, ''),
  coalesce(email, ''),
  'new',
  CASE email_status WHEN 'sent' THEN 1 ELSE 0 END,
  created_at / 1000
FROM inquiries_before_v2
WHERE true
ON CONFLICT (id) DO NOTHING;
