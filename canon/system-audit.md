---
layer: system
status: living
date: 2026-12-16
owner: Adrian
sites: both
supersedes: none
superseded_by: none
---

# System audit · the data and caretaker systems under version 2

[Start here](README.md) · [Rulings](rulings.md) · [The grid](system/grid.md) · [Two sites](system/two-sites.md)

Written 16 December 2026 by Fable, on the `v2` branch at commit `c3420b5`. Adrian asked for the systems underneath the site to be picked apart while he is away: the registry, stock, caretaker records and invitations, the garden, the glow, dream privacy, the door, and how the two sites share data.

This is a reading of the code against the rulings. Nothing here touched production data or `main`. Each finding names its file, says what goes wrong in plain words, and says what to do. Where a finding needs Adrian's word it says so; everything else can be built without him.

## The short version

The foundations are strong. The ownership path (codes, invitations, passings) is careful, every studio route is locked, no caretaker email reaches a public page, and the dream rules are enforced inside the database itself, not only in code.

Four things were wrong enough to fix today. Five more should be done before anyone real is invited. Two need Adrian's decision.

| | What | State |
|---|---|---|
| 1 | A dream Adrian removed for abuse still showed on the piece's own page | Fixed, PR 230 |
| 2 | A past caretaker could make their old words public on the next caretaker's piece | Fixed, PR 230 |
| 3 | A commission or purchase request was thrown away when the email service was not set up | Fixed, PR 230 |
| 4 | The door could be flooded with photographs from many addresses | Fixed, PR 230 |
| 5 | A welcome pressed on the preview can email a real person a link that does not work | Fixed, PR 238 |
| 6 | Stock and the registry do not know about each other, so a sold piece can keep saying "available" | Built (PR 244: migration 061, studio Stock screen at /admin/stock); on the preview database since 16 December, not production |
| 7 | Every Mandala Codes preview reads and writes the live database | Mandala Codes PR 467 open for Adrian's review |
| 8 | There was no way for the studio to remove a shining garden answer | The action is built (PR 232); the studio button is on the Words screen |
| 9 | Nobody can be forgotten: door requests and inquiries can never be erased | Built (PRs 241, 246: migration 060, erase on the studio door and Inquiries screens); on the preview database since 16 December, not production |
| 10 | What happens to a piece's glow when it passes to a new caretaker | Decided 16 December (G43): the light belongs to the piece. Built |
| 11 | A shining dream goes dark at a passing, a shining garden answer does not | Decided 16 December (G44): it stays readable, with no name. Built |

## What was read

Read in full: `functions/api/atlas.js`, `atlas/dreams.js`, `atlas/mirror.js`, `_lib/dreamsWall.js`, `_lib/collectorField.js`, `utils/resonantGrid.ts`, `_lib/pieceLight.js`, `_lib/collectorGarden.js`, `collector/garden.js`, `_lib/collectorPrivacy.js`, `collector/privacy.js`, `_lib/caretakerDoor.js`, `caretaker-door.js`, `admin/caretaker-door.js`, `_lib/artworkInvitations.js`, `invitations/*`, `_lib/invitationLetter.js`, `_lib/admin.js`, `_lib/auth.js`, `_lib/staff.js`, `originals.js`, `_lib/physicalOriginals.js`, `admin/originals.js`, `inquire.js`, `_lib/inquiryStore.js`, `admin/shine-removals.js`, `v2/model/[name].js`, migrations 053 to 059, and the Mandala Codes Atlas boundary (`functions/api/atlas/_middleware.ts`, `index.ts`, `account/pieces.js`, `wrangler.toml`).

Read in part: `_lib/collectorDreams.js` (creation, the public read, the yearly ritual, the state a viewer sees) and its migration 029 triggers.

Checked by script: that every file under `functions/api/admin/` asks for an admin session, and which public routes have no sign-in at all.

Not read closely, so not vouched for here: the code claim and passing internals (`keeperClaim.js`, `caretakerPassing.js`, `claimSilence.js`), invoices and Stripe, certificates, the Piece Record files, the recovery archive. They have large test suites of their own. Nothing was run against live data.

## What is sound

- **Every studio route is locked.** All 40 files under `functions/api/admin/` require an admin session; the two exceptions are the retired login and logout stubs. Writes to the registry also need the ten minute unlock, bound to the one signed-in session.
- **Invitations are safe.** The link's secret is stored only as a hash, opens once, expires, is tied to one email address, and the person must be signed in with that verified address. A sale's invitation also answers to the sale's buyer.
- **The door tells nobody anything.** Kept, throttled or a robot, every answer is the same, so it cannot be used to find out who holds a piece. Photographs go to the private bucket.
- **A city only shows where its caretaker placed it** (A1, A2, A3). The globe and the dreams wall use the same rule word for word: placement on, a trusted city, held now, an adult. A name joins a city only when the name was opened too.
- **Dreams are guarded in the database.** One standing dream per piece, archived at a passing, the previous writer powerless afterward. Garden answers can never be edited or deleted, and "shine is permanent" is a database rule.
- **No caretaker email is in the repository or in any public feed.** The only addresses in the code are Adrian's own.
- **The glow never leaks a count.** The feed carries one of four coarse steps (G3, G5). What a caretaker paid is never read (G1, S4).

## Fixed today

### 1 · A removed dream still showed on the piece page (G18)

`getPublicCollectorDream` in `functions/api/_lib/collectorDreams.js` is what the piece page reads. It never looked at `collector_shine_removals`. So when Adrian removed an abusive dream in the studio, it left the dreams wall and the Piece Record but stayed on the piece's own public page, and still counted as "shared" in the glow. The ruling is that a removal takes effect on the next request.

Fixed: the piece page now leaves out a removed dream, and the glow counts it as placed but no longer as shared (`functions/api/atlas.js`). Test in `tests/shine-removals.test.ts`.

### 2 · A past caretaker could publish on the next caretaker's piece (G19)

`setGardenAnswerTier` in `functions/api/_lib/collectorGarden.js` let the writer of a garden answer move it to "Let it shine" at any time, even after passing the piece on. That included sealed words nobody else has ever read. The words would then appear in public on the new caretaker's piece, beside the new caretaker's city, without the new caretaker having any say. G19: the caretaker is the one approver of what shines from their piece. The dream already had this rule; the garden did not.

Fixed: only the person who holds the piece now can make words shine. A past writer still reads all their own words and may still seal them. The heirs' right is unchanged: the new caretaker may let a kept answer shine where its writer left that open. Test in `tests/collector-garden.test.ts`.

### 3 · Requests lost when email is not set up

`functions/api/inquire.js` promised that every commission and purchase request is kept as a row before the email goes. But it checked for the email service first and stopped, so on any deployment without the key (the preview, or a lapsed key) the request was thrown away. It also trusted the shape of what was sent: a field that was not text made it fail after the row was stored.

Fixed: the row is kept first, always. Fields must be text and are capped in length. Tests in `tests/inquiry-store.test.ts`.

### 4 · The door could be flooded

The door kept five requests a day per address, each with up to four 8 MB photographs. Many addresses could fill the private bucket. Fixed: no more than 150 requests are kept per day from everyone together; the rest get the same quiet answer (`DOOR_LIMITS.perDayAll`). Test in `tests/caretaker-onboarding.test.ts`.

## Open · do these before anyone real is invited

### 5 · A welcome on the preview can write to a real person

`letterOrigin` in `functions/api/_lib/invitationLetter.js` builds the link in the letter from the `PUBLIC_SITE_URL` setting and falls back to `https://adrianrasmussen.com`. The door and "Welcome this piece" exist only on version 2, which runs against the preview database. If the preview has an email key but no `PUBLIC_SITE_URL`, one press registers the piece in the preview database and emails the person a link to the live site, where that invitation does not exist. They would click and be told it is not found.

Fixed in PR 238 (16 December): a code guard, so no Cloudflare setting has to be right. On a preview host (`*.pages.dev`, `v2.`, `dev.`, local) the personal link points back at that host (`letterOrigin` and `invitationLinkFor` take the request's origin), and the letter is held, with no call to the email provider, unless the address is in the optional `LETTER_TEST_RECIPIENTS` setting (comma separated). A held letter is recorded as `not_configured` with `preview_recipient_held`, and the studio's door page says it was held. It covers both `/api/admin/invitations` and the door's welcome. Live hosts behave as before. Test: `tests/caretaker-onboarding.test.ts`.

### 6 · Stock and the registry are two records of one object (S2)

`physical_originals` (migration 053) is Adrian's count. `keeper_pieces` is the registry. They share nothing but the catalogue id. No code marks an original `collected` when a sale is verified, an invoice is paid or an invitation is accepted. So the day a piece sells, its page keeps saying "available" until Adrian remembers to change the stock screen by hand. That breaks S2 in the one direction that matters.

Also in this table: nothing links an inquiry to a reservation, so two people can be told the same piece is available; there is no history of status changes; and only catalogue works can have stock, so a piece that entered through the door (PC-001 and on) cannot.

Do: one additive migration that gives `physical_originals` an optional `keeper_piece_id`, and a step on the studio's sale screen where Adrian picks which counted original was sold, which then sets it to `collected`. It cannot be automatic: a verified sale records the artwork and its number, not which size left the studio, so the code cannot know which row to change (checked in `functions/api/_lib/artistSales.js` and migration 032). This is the most useful next build, and it touches the sale path, so it wants its own careful change and a preview migration with Adrian's yes.

### 7 · Mandala Codes previews use the live database

`wrangler.toml` in `adroart/mandalacodes` binds the live database and has no preview section. Cloudflare applies the live settings to every preview deployment, so any branch pushed there reads and writes real accounts and profiles. The art site fixed exactly this for itself (`[env.preview]` in its own `wrangler.toml`); Mandala Codes did not.

Do: add an `[env.preview]` block there pointing at `adrian-website-preview`. That is a Mandala Codes change, so it goes as a PR for Adrian's review.

### 8 · No way to remove a shining garden answer from the studio

`removeShoneGardenAnswer` exists and the wall honours it, but no studio route calls it. If someone places abusive words in a garden and lets them shine, the only way to take them down is a hand-typed database command. G18 says Adrian tends after publication; for garden answers he cannot yet.

Built 16 December: `/api/admin/shine-removals` now accepts a garden answer id as well as a dream id, with the same audit row (`tests/garden-shine-removal.test.ts`). Still to do: neither dream removals nor garden removals have a button on a studio screen yet; both are reached only through the route.

### 9 · Nobody can be forgotten

`caretaker_door_requests` and its details forbid every delete and every change to the name, email and story, by database trigger. `inquiries` has no rule at all and keeps names, emails and what people wrote forever. If a person asks Adrian to remove what they sent, it cannot be done without dropping triggers by hand. For a registry that promises care with people's words, this needs an honest path.

Do: an audited "erase" action in the studio that blanks the personal fields of one door request or one inquiry and records that it happened. For the door this needs a small migration, because the trigger must allow that one change.

## Decided 16 December (was: needs Adrian)

Both were decided on Adrian's behalf when he asked for everything to be brought together (rulings G43, G44). Either can be changed later. The text below is the finding as first written.

### 10 · What happens to the glow at a passing (G2)

Today it is mixed. When a piece passes on, its dream is archived, so the dream stops feeding the light. But the previous caretaker's yearly rituals and garden answers keep counting, because `functions/api/atlas.js` counts them by piece and not by who placed them. So a new caretaker starts with a light that is partly someone else's and partly reset.

G2 says the glow is "how much the caretaker interacts with and feeds the piece". The pillar says "when you feed the fire, the fire grows" and that everything placed in a piece lives with it beyond any of our lives.

Recommended: the light belongs to the piece. Everything ever placed in it keeps feeding it, and a new caretaker inherits a warm light and adds to it. It matches the pillar, it means a passing never dims a piece, and it is the smaller change. The other reading (each caretaker starts at the base glow) is also easy to build. One question for the morning list.

### 11 · A dream goes dark at a passing, a garden answer does not (G17)

A shining dream is archived and its sharing closed when the piece passes on. A shining garden answer stays on the wall forever. Both are "words that shine", and G17 says "once it shines it stays shining". This sits beside open conflict 13 in the rulings (planting a new dream also takes the old one off the wall).

Recommended: a dream that shone stays readable in the piece's history and on the wall as a past dream, with no name, the way garden answers do. The code already has a table for exactly this (`collector_historical_dream_publications`), so it is a rule to switch on, not a rebuild.

## Open · correctness, smaller

| # | Where | What goes wrong | Do |
|---|---|---|---|
| 12 | `_lib/caretakerDoor.js` `welcomeDoorRequest` | If the letter fails, or a retry lands after the invitation was made, the link's secret is gone. The welcome is recorded as done with a failed letter, and the door screen has no way to send again; Adrian must revoke and re-invite on the invitations screen. A welcomed request also still reads as "new" and can be set aside | Done 25 December: the door says when the letter did not go and makes a new invitation; a welcomed request has its own status and cannot be set aside |
| 13 | `_lib/caretakerDoor.js` `keepDoorRequest` | If the private bucket is not bound, photographs are dropped without a word and the person is still told it was received | Done 25 December: refused as unavailable when photographs have nowhere to go |
| 14 | `_lib/caretakerDoor.js` `senderFingerprint` | The hash that slows repeat senders uses a secret; if no secret is set it falls back to a fixed word that anyone can read in this public repository, and the stored value can then be turned back into an address | Done 25 December: with no secret the door keeps no request |
| 15 | `_lib/dreamsWall.js` `buildDreamsWall` | The next page starts strictly before the last time shown, so two words that shone in the same instant at a page edge lose one. It also reads every shining word and sorts in memory on each request | Done 25 December: words that shone in the same instant stay on one page. The sort in memory is fine until there are thousands |
| 16 | `functions/api/atlas.js` | Every visit to the globe re-reads every table and re-checks every piece's whole history, uncached. One damaged history row returns an error for the entire feed, so one bad piece turns off the globe on both sites | Done: a damaged piece is left out and the globe stays on. Not cached, on purpose: a city somebody hides must be gone at once (tests/collector-living-record.spec.ts holds that) |
| 17 | `_lib/collectorGarden.js` `getGardenState` | The number of questions answered includes other people's sealed answers, so a new caretaker can tell that a sealed answer exists | Done 25 December: only answers the viewer may read are counted |
| 18 | `functions/api/atlas/mirror.js` | A leftover from before G28. Its notes say the ledger lives on Mandala Codes, and it fetches Mandala Codes, which now fetches this site | Done 25 December: removed |
| 19 | `functions/api/inquire.js` | When the count says "available", the wording in Adrian's email is taken from what the visitor's page sent. The fallback inbox is a personal address written in public code | Done 25 December: the server writes the wording. The inbox is a setting, `INQUIRY_TO_EMAIL`; the fallback stays until Adrian has seen mail arrive at the studio address (launch plan) |
| 20 | Past caretaker pieces | The title Adrian types when welcoming a piece becomes public on the globe and the wall. People call their piece by personal names | Done 25 December: the hint is on the welcome screen |

## Open · schema choices that will hurt later

- **Migrations are applied by hand and tracked in prose.** `migrations/README.md` says which database has which file. Production has none of 053 to 059; the preview has 056 to 059. Every reader in the code tolerates a missing table, which is good, but it also means a forgotten migration fails silently: the garden just answers "unavailable". Before launch, write one script that asks a database which of these tables exist and prints the gap.
- **Two files are numbered 053** (`053_physical_originals.sql`, `053_piece_lights.sql`). It works, because the journal goes by name, but "migration 053" in a note is ambiguous. Never renumber them; just never reuse a number again.
- **Three ways of writing time.** Seconds as numbers (053, 058), milliseconds as numbers (piece lights, staff), and written dates everywhere else. Each works alone. Any report that joins stock or inquiries to the registry will need converting. New tables should use the written form the registry uses.
- **Stock rows have no uniqueness and no link** (finding 6).
- **Mandala Codes reads `keeper_pieces` directly** (`functions/api/account/pieces.js` there) from the shared database. A column renamed here breaks that page there with no warning in either repository's tests. Either move that read behind an endpoint on this site, or add a small contract test here that names the columns Mandala Codes depends on.
- **Rate limits are per server instance** (already noted in `SECURITY.md`). The door now has a real limit in the database. `/api/inquire` and `/api/subscribe` do not; each inquiry sends a paid email.

## How the two sites share data, as it stands

One database, two sites. Accounts, profiles and sign-in are truly shared (G27). The registry is written only by this site; Mandala Codes' own Atlas writes return "moved" (G28 holds in code, checked in `functions/api/atlas/_middleware.ts` there). Its globe reads this site's `/api/atlas` and adapts it. Its "my pieces" page reads `keeper_pieces` straight from the database. Mandala Codes still writes its own oracle tables, collections and profiles there, which is right.

Two weak points: finding 7 (previews on the live database) and the direct table read above. The Mandala Codes globe also still ignores the size and glow the feed sends until PR 460 there is merged (rulings, conflict 2).

## Suggested order

1. Finding 5, a setting, before any letter is sent to anyone.
2. Finding 6, stock linked to the registry. One migration, preview first.
3. Findings 8 and 9, the two missing studio actions.
4. Finding 7, the Mandala Codes preview database, as a PR there.
5. Findings 10 and 11 once Adrian has answered.
6. The table of smaller items, in any order.
