# When the live site already has an `inquiries` table

Only for launch day, and only when the preflight says `058_inquiries.sql` is a clash. Production changes need Adrian's typed yes.

**Why.** The live site (`main`) and version 2 each wrote an `inquiries` table, with different columns. If the live one was created in production, `058` cannot make version 2's table: the whole migration run stops there, and nothing after it is applied.

**In this order**, after the backup:

1. `npx wrangler d1 execute adrian-website --remote --file scripts/v2/launch-inquiries-1-move-aside.sql`
2. `npm run db:preflight -- adrian-website` must now say "Safe".
3. `npx wrangler d1 migrations apply adrian-website --remote`
4. `npx wrangler d1 execute adrian-website --remote --file scripts/v2/launch-inquiries-2-carry-over.sql`
5. Compare `SELECT count(*) FROM inquiries_before_v2` with `SELECT count(*) FROM inquiries`.

6. `inquiries_before_v2` still holds people's names and emails, and the studio's "Erase what they sent" does not reach it. Once the counts agree and Adrian says yes, drop it.

Between step 1 and the switch, the live site still emails every request but cannot keep a copy, so do the switch soon after.

Rehearsed on a local copy: `tests/launch-inquiries.test.mjs`.
