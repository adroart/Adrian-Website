# Migrations for the `adrian-website` D1 database

This directory is the **only** one that migrates this database. It is shared
with the Mandala Codes site (mandalacodes.com), whose repo used to keep its own
migrations here-but-elsewhere; they were consolidated into this directory on
2026-09-01 and removed there.

That is not tidiness. D1 records applied migrations in a `d1_migrations` journal
keyed by **filename** — not content, not repo. One database, one journal. Two
directories pointing at it means the first to use a name claims it, and the
other's file of that name is treated as already applied and skipped in silence:
no tables, no error. Both repos had a `001_init.sql` with different content, and
only one of them ever ran.

Two rules follow:

- **Never rename a migration that has been applied.** The journal matches on the
  name, so a rename makes D1 run it again — usually onto tables that already
  exist. The four files carrying `better_auth`, `rate_limit` and the two
  `mandalacodes_oracle_*` names arrived from the other repo under their exact
  names for this reason.
- **Never give this database a second migrations directory**, in this repo or
  any other.

Files whose work belongs to the Mandala Codes site say so in their name
(`NNN_mandalacodes_*.sql`), so where a table came from stays readable.

## Applied by hand

Some migrations are applied to production by hand, on purpose, after review:

- `053_piece_lights.sql` (piece lights).
- `054_staff_members.sql` (the staff list shared with the lighting site, managed
  at /admin/people). It is `CREATE TABLE IF NOT EXISTS`, so running it twice is
  harmless. Until it is applied the table grants nothing and only `ADMIN_EMAILS`
  admins can open the admin; nothing breaks.

  `npx wrangler d1 execute adrian-website --remote --file migrations/054_staff_members.sql`
- `055_per_keeper_passing_rules.sql` (each keeper's own first reveal of the artist's
  message, and the yearly intention locked per keeper instead of per piece). It
  creates one table and replaces one unique index; every statement is safe to run
  twice. Until it is applied the message keeps its once-per-piece first reveal
  and a locked yearly intention by a previous keeper still blocks the new keeper's
  confirm for that year; nothing breaks.

  `npx wrangler d1 execute adrian-website --remote --file migrations/055_per_keeper_passing_rules.sql`
- `056_collector_garden_answers.sql` (the garden keeps many answers, each under its
  question in one of the three homes, plus Adrian's after-the-fact removals). Every
  statement is safe to run twice. Until it is applied the garden API answers 503,
  the caretaker's garden keeps routing through the dream alone, the dreams wall
  shows dreams only, and the glow counts no answers; nothing breaks.

  `npx wrangler d1 execute adrian-website --remote --file migrations/056_collector_garden_answers.sql`
- `057_caretaker_letters_and_door.sql` (the studio letter's delivery record and the
  public door's private requests, canon/why/totality.md 8.3). Two new tables, every
  statement `IF NOT EXISTS`. Until it is applied the invitation list still loads
  (no letter states), a letter send is refused after the invitation is made (the
  link is still shown once to copy), and the door answers that it is unavailable.
  Applied to adrian-website-preview on 16 December 2026 (with Adrian's yes); not yet to production.

  `npx wrangler d1 execute adrian-website-preview --remote --file migrations/057_caretaker_letters_and_door.sql`
- `058_inquiries.sql` (version 2, backlog P4: every commission and purchase
  request kept as a private row before the studio email is sent, with
  availability rechecked from `physical_originals` at the moment of sending).
  Safe to run twice. Until it is applied `/api/inquire` sends the email exactly
  as before and simply stores nothing. Applied to adrian-website-preview on
  16 December 2026; not yet to production.

  `npx wrangler d1 execute adrian-website-preview --remote --file migrations/058_inquiries.sql`

- `059_caretaker_door_onboarding.sql` (the door reworked after Adrian's notes of
  16 December: what a caretaker tells about a piece that may never have been on
  file, more photographs, and Adrian's one-press welcome that registers the
  piece, invites them and sends his letter). Additive and safe to run twice.
  Until it is applied the door still keeps requests and shows them, without the
  extra details, and the welcome press is refused. Applied to
  adrian-website-preview on 16 December 2026; not yet to production.

  `npx wrangler d1 execute adrian-website-preview --remote --file migrations/059_caretaker_door_onboarding.sql`

- `060_personal_data_erasures.sql` (system audit finding 9: a person who wrote
  through the door, or sent an inquiry, can be forgotten). One new table that
  records each erasure, and the two door triggers recreated so that only an
  erased request's personal fields can be blanked. Safe to run twice. Until it
  is applied the studio's "Erase what they sent" answers that it is not ready
  and nothing changes. Applied to adrian-website-preview on 16 December 2026 (with Adrian's yes); not yet to production.

  `npx wrangler d1 execute adrian-website-preview --remote --file migrations/060_personal_data_erasures.sql`

- `061_original_registry_link.sql` (system audit finding 6: stock meets the
  registry). One optional column on `physical_originals` naming the registered
  piece a counted original became, set from the studio Stock screen
  (`/admin/stock`). NOT safe to run twice (a plain `ADD COLUMN`); a second run
  stops with "duplicate column name" and changes nothing. Until it is applied
  the Stock screen still counts and changes states, and "say which one went"
  answers that it is not ready. Applied to adrian-website-preview on 16 December 2026 (with Adrian's yes); not yet to production.

  `npx wrangler d1 execute adrian-website-preview --remote --file migrations/061_original_registry_link.sql`

- `062_caretaker_links.sql` (the dreams wall as a place people connect, Adrian
  16 December 2026). A person's own links ("Your links" in the collector
  wording) and one tick for sharing them. Links show only under a dream the
  person signed, never on an anonymous dream or a garden answer. Safe to run
  twice. Until it is applied, `/api/collector/links` answers 503
  `links_unavailable` and the wall shows signatures without links. Also holds
  two short lines of their own (`about`, `open_to`), added before any apply. Applied to adrian-website-preview (by its journal, 24 December 2026); not yet to production.

  `npx wrangler d1 execute adrian-website-preview --remote --file migrations/062_caretaker_links.sql`

- `063_piece_walls.sql` (a wall of words for each piece, Adrian 16 December
  2026: a QR beside a public piece opens it; people leave words and answer each
  other under their name and tag). Posts are never deleted, only taken down
  with when, by whom and why; the words cannot change once posted. Safe to run
  twice. Until it is applied, `/api/wall/<id>` answers 503 `wall_unavailable`
  and the wall page says it is not open yet (the preview shows labelled
  sample words). Applied to adrian-website-preview (by its journal, 24 December 2026); not yet to production.

  `npx wrangler d1 execute adrian-website-preview --remote --file migrations/063_piece_walls.sql`

- `064_piece_fires.sql` (each physical piece's fire, Adrian 20 December 2026:
  guests who scan the card beside a piece feed it, and whoever holds the piece
  looks after it, canon/rulings.md G58). Two tables: `piece_fires` (open to
  new words from guests, who set it) and `piece_wall_keeper_removals` (abuse a
  holder took off their piece's fire, with its kind; never deleted, only put
  back by the studio; the post's row is never touched). Safe to
  run twice. Apply right after 063, together: once 064 is missing the wall
  reads answer 503 `wall_unavailable`. Applied to adrian-website-preview (by its journal, 24 December 2026); not yet to production.

  `npx wrangler d1 execute adrian-website-preview --remote --file migrations/064_piece_fires.sql`

- `065_piece_wall_guests.sql` (guests leave words with no account, Adrian 23
  December 2026, canon/rulings.md G62). One table, `piece_wall_guests`: the
  first name and optional Instagram handle a guest shows beside their words,
  and a one-way hash of where the words came from to slow floods (never read
  back). The words themselves stay ordinary `piece_wall_posts` rows. Safe to
  run twice. Apply right after 064. Until it is, guests are asked to sign in
  as before. Applied to adrian-website-preview (by its journal, 24 December 2026); not yet to production.

  `npx wrangler d1 execute adrian-website-preview --remote --file migrations/065_piece_wall_guests.sql`

- `066_short_links.sql` (what the codes engraved in wood open, Adrian 23
  December 2026). `short_links` maps a four character code to a page, and
  `short_link_changes` keeps every change of direction. A link is never
  deleted and its code never changes. Safe to run twice. Until it is applied
  `/Q/<code>` answers 503 and the directory on `/qr` lists everything else.
  Applied to adrian-website-preview (by its journal, 24 December 2026); not yet to production. Apply to production before anything is engraved.

  `npx wrangler d1 execute adrian-website-preview --remote --file migrations/066_short_links.sql`

- `067_guest_book_ways.sql` (the ways a guest leaves for people to reach them,
  Adrian 23 December 2026, canon/rulings.md G67 and G68). `piece_wall_guest_ways`
  holds a website, shown, and an email, never shown and only used once its owner
  says yes from their inbox; `piece_wall_link_removals` holds one link taken down
  as abuse while the words stay; `piece_wall_letters` counts letters passed on,
  never their words. Safe to run twice. Apply right after 065. Until it is,
  guests can still leave a name and an Instagram. Applied to adrian-website-preview (by its journal, 24 December 2026); not yet to production.

  `npx wrangler d1 execute adrian-website-preview --remote --file migrations/067_guest_book_ways.sql`

- `068_fire_letters.sql` (the letter a keeper gets when their piece's fire is
  fed, Adrian 23 December 2026, canon/rulings.md G70). One table,
  `fire_letters`: for each keeper and piece, when the last letter went, whether
  they stopped them, and the random key in the stop link. Safe to run twice.
  Until it is applied, fires work as before and no letter is sent. Applied to adrian-website-preview (by its journal, 24 December 2026); not yet to production.

  `npx wrangler d1 execute adrian-website-preview --remote --file migrations/068_fire_letters.sql`

- `069_keeper_backup_email.sql` (a keeper's backup email, Adrian 23 December
  2026, canon/rulings.md G72 and G73). `keeper_backup_emails` holds one address
  for each account, used only once its owner says yes from that inbox;
  `keeper_backup_links` holds the one-tap links as hashes; `piece_gift_words`
  holds what a giver seals in a piece before anyone keeps it;
  `piece_hand_overs` and `claim_silence_seen` belong to passing it on (G74).
  Safe to run twice. Nothing reads these while
  `LAUNCH_FLAGS.pieceIsKey` is off. Applied to adrian-website-preview (by its journal, 24 December 2026); not yet to production.

  `npx wrangler d1 execute adrian-website-preview --remote --file migrations/069_keeper_backup_email.sql`

- `070_private_words_on_passing.sql` (what happens to a keeper's private words
  when their piece passes on, Adrian 24 December 2026, canon/rulings.md G76).
  `keeper_private_words_choices` holds the keeper's choice, shared or destroyed;
  a trigger on `keeper_pieces` destroys the words in the moment the piece gets a
  new keeper. Adds `destroyed_at` to `collector_garden_answers`, so it needs 056
  first and **cannot run twice**. Until it is applied the choice is not shown
  and private words are shared. Applied to adrian-website-preview (by its journal, 24 December 2026); not yet to production.

  `npx wrangler d1 execute adrian-website-preview --remote --file migrations/070_private_words_on_passing.sql`

- `071_piece_people.sql` (the people on a piece, Adrian 23 December 2026,
  canon/rulings.md G71). `piece_invitations` holds each letter asking someone on,
  its link as a hash; `piece_second_keepers` is the view of who keeps a piece
  beside its main keeper now. It also changes two older rules: moving a piece to
  another city no longer counts as a change of keeper (it silently took everyone
  off the piece), and someone already on a piece may ask for it or be handed it.
  Safe to run twice. Apply after 070. Until it is, nobody can be asked on and
  everything else works as before. Applied to adrian-website-preview (by its journal, 24 December 2026); not yet to production.

  `npx wrangler d1 execute adrian-website-preview --remote --file migrations/071_piece_people.sql`

- `072_words_added.sql` (people come back to words they left and write on under
  them, Adrian 24 December 2026, canon/rulings.md G78). `words_added` holds each
  addition, `words_added_removals` one taken down as abuse, and
  `guest_words_claims` which guest words someone took into their account.
  Nothing in them can be edited or deleted. Needs 056, 063, 065 and 070 first.
  Safe to run twice. Until it is applied everything reads as before and adding
  says it is not open yet. Applied to adrian-website-preview (by its journal, 24 December 2026); not yet to production.

  `npx wrangler d1 execute adrian-website-preview --remote --file migrations/072_words_added.sql`

- `074_legacy_pieces.sql` (pieces from before the grid, canon/rulings.md G81 to
  G85). `legacy_pieces` marks an original before it is claimed, for good;
  `caretaker_door_shown` and its removals hold what a legacy keeper chose to show;
  `commissioned_pieces` holds pieces made for one person. Safe to run twice. Until
  it is applied numbers read as the plain claim order and nothing shows as legacy.
  Applied to adrian-website-preview on 25 December 2026, with Adrian's yes; not yet to production.

  `npx wrangler d1 execute adrian-website-preview --remote --file migrations/074_legacy_pieces.sql`

- `073_claim_second_wait.sql` (Adrian is asked before silence passes a piece,
  Adrian 24 December 2026, canon/rulings.md G75). `claim_second_waits` holds when
  Adrian was asked and asked again; `claim_answer_links` holds the one-tap links
  in the letters about a claim, as hashes. Safe to run twice. Nothing reads these
  while `LAUNCH_FLAGS.pieceIsKey` is off; with it on and this not applied, silence
  passes nothing. Not yet applied anywhere.

  `npx wrangler d1 execute adrian-website-preview --remote --file migrations/073_claim_second_wait.sql`

- `076_invoice_deliveries.sql` (a paid piece on its way to its buyer, 27 December
  2026). `invoice_deliveries` holds, per invoice, the shipping company, tracking,
  whether insurance was wanted (canon/rulings.md S15), and the days it left,
  arrived or arrived damaged. Safe to run twice. Until it is applied invoices read
  as before and the studio's delivery form says it is not open yet. Applied to
  adrian-website-preview on 27 December 2026, with Adrian's yes; not to production.

  `npx wrangler d1 execute adrian-website-preview --remote --file migrations/076_invoice_deliveries.sql`
