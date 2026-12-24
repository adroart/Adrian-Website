---
layer: plan
status: living
date: 2026-12-16
owner: Adrian
sites: art
supersedes: none
superseded_by: none
---

# The launch plan · what must be true for version 2 to replace the live site

> One ordered checklist. Work it from the top: each stage makes the next one safe. A box is ticked only with evidence beside it. Above this file: [the rulings](rulings.md) and [the blueprint](blueprint.md) (they win). This file is about replacing adrianrasmussen.com with version 2 without losing a visitor, an inquiry, a search ranking or a record.

Reviewed 16 December 2026 against the `v2` branch. Method: version 2 was built twice (as the preview, and as the public will see it), 70 pages of each were opened by a browser on a desktop and a phone screen, and the code behind purchases, the database, email, search, errors, legal pages and images was read.

This plan is about the launch. Its companion, [the system audit](system-audit.md), is about the data and caretaker systems underneath; its open findings 5 to 9 are part of launch and are named in the stages below.

## Where it stands, in one paragraph

Version 2 is a working site on the preview. What stands between it and launch is not the rooms themselves. It is five things: the production database has none of version 2's tables; requests arrive only by email, and the studio has no screen to read the ones the database keeps; a third of the addresses (Journal, Poetry, Inquire, the series pages, Privacy, Terms) still open in the old site's frame with the old menu; the privacy page does not describe what version 2 collects; and several rooms hold stand-ins that vanish or need a ruling when the public build is made. Nothing found would lose existing data: every version 2 migration only adds.

## Until then: adrianrasmussen.com/v2

Since 23 December 2026 (H20) version 2 has an address on the live domain, beside the current site. `workers/v2-mount.js` passes `/v2` and `/v2/*` through to the `v2` branch's preview, so a merge into `v2` shows there within minutes. It is a preview: stand-ins show, the preview database is used, and every answer says noindex. Deploy with `npx wrangler deploy -c wrangler.v2.toml`; it changes only when that file does.

For anyone building on `v2`: write addresses from the root as always (`/creations`, `/api/...`). `utils/v2/mount.ts` moves links and requests under `/v2`. The one thing it cannot move is `window.location.href = '/x'`; write `withMount('/x')`.

It must come down before the switch, because version 2 keeps its own files under `/v2/` (Stage 13).

## Waiting on Adrian

Each of these blocks a box below. None blocks the building.

1. **Rendered rooms at launch.** P2 says rendered pictures are preview only and launch uses a real photograph or none. R14 (later the same day) chose Spaces as his art rendered into rooms. Today the public build shows eight drawn rooms labelled "Render". Do labelled room renders ship at launch (R14 wins for rooms), or do Spaces and the room view stay preview only until photographs exist?
2. **The privacy page and the terms.** Both were written for the old site. A draft that matches what version 2 really does is in [Stage 8](#stage-8--legal-and-privacy). It needs his read and his yes before it goes live, because it speaks in his name.
3. **Stock.** S2: nothing reads "available" without a counted original. The public build today shows "Confirm availability" on every piece and an "Available originals" link that leads to an empty list. Either he counts at least the pieces he wants shown as ready (the studio screen exists), or the "Available originals" links stay hidden until he has.
4. **Which mailbox receives requests.** The site sends requests to his personal Gmail unless `INQUIRY_TO_EMAIL` is set. Every page tells visitors to write to hello@adrianrasmussen.com. Confirm that hello@ is read, and which address should receive requests.
5. **The one-line yes for production.** Applying migrations to the production database and flipping the switch each need his typed yes on the day (the Mac's safety check asks for it).
6. **The count wording** on a piece page ("One of five at this size"). Already open as rulings conflict 16; the public build shows a proposed line today.
7. **The app icon.** The home screen and browser icons were missing files. They are now the letter A from the existing favicon. If he has a mark, it replaces three small files.

## The checklist

### Stage 1 · The switch

- [x] One switch, read the same way by the page, the build and the server. `utils/v2/launch.ts`, `V2_LAUNCHED`. Before this, launching needed three settings to agree, and the obvious way to set them would have shown every placeholder to the public. `tests/v2-launch-switch.test.ts`. (PR 234)
- [x] A way to see the public build before launch. `VITE_ART_EXPERIENCE=live npm run build` builds version 2 with no stand-ins. (PR 234)
- [x] A rehearsal that fails loudly. `npm run test:launch` opens every room of the public build with every API down and checks: no placeholder or creation list code, one heading, its own title and description, the right canonical address, private addresses hidden from search, no page error, every menu word opens a room. 25 of 25 pass on 16 December. (PR 234)
- [x] Bring `main` into `v2`. Done 23 December 2026 (11 commits). Do it again after every change to `main`, so launch day is a clean merge.
- [ ] `main` carried its own `056_inquiries.sql`, a differently shaped `inquiries` table. It is dropped here in favour of `058_inquiries.sql`. If it was ever applied to production, `058` would quietly do nothing and requests would not be kept, so look at production's `inquiries` table before applying (the live site's own code still writes the old shape).
- [ ] Run `npm run test:launch`, `npm run test:v2` and `npm run test:e2e` in CI on pull requests into `v2`. Today CI runs type checks and unit tests only; the browser suites run by hand.

### Stage 2 · The database

Production (`adrian-website`) has none of version 2's tables. The preview database (`adrian-website-preview`) has them. Every version 2 migration only adds tables and is safe to run twice; none changes or removes existing data, so rollback of the site never needs a rollback of the database.

The hazard is the journal, not the SQL. D1 remembers applied files by name. Files applied by hand with `d1 execute` do the work but leave no journal row, so `wrangler d1 migrations apply` would run them again. The newer files are safe twice. `052_living_record.sql` and several older ones are not.

- [x] A read-only check that says what a database still needs. `node scripts/migration-preflight.mjs adrian-website` reads the journal and the schema (two SELECTs, nothing written) and prints, per file: journaled, applied by hand, missing, partial, or drifted, and what to do. It exits non-zero when a blind `migrations apply` would be unsafe. `tests/migration-plan.test.mjs`.
- [x] The check was run against production and the preview from the Mac on 16 December 2026 (read only, with Adrian's yes, from `v2` at 0e5b6b4).

  **Production** (`adrian-website`): 58 journal rows, 98 tables. Verdict: safe to apply.

  | File | State | Do |
  |---|---|---|
  | `052_living_record.sql` | missing | apply |
  | `053_physical_originals.sql` | missing | apply |
  | `053_piece_lights.sql`, `054_staff_members.sql`, `055_per_keeper_passing_rules.sql` | applied by hand, not in the journal | safe twice; the apply will run them again and journal them |
  | `056` to `059` | missing | apply |
  | `060_personal_data_erasures.sql`, `061_original_registry_link.sql` | missing | apply |

  The journal ends at `051_invoice_quote_source.sql`. So one `wrangler d1 migrations apply adrian-website --remote` brings production level, running eleven files in order. Note that 052 (the living record) goes in with them: it was held back until now and the keeper rollout flag stays off.

  **Preview** (`adrian-website-preview`): 63 journal rows, 109 tables. It holds everything, but 056 to 061 were applied by hand. 060 and 061 cannot run twice, so a blind apply there is not safe until their six names are recorded in its journal.
- [ ] Preview only: record `056` to `061` in its journal with one reviewed `INSERT INTO d1_migrations (name) VALUES (...)` per file, so the journal tells the truth. Production needs none of this.
- [ ] From now on apply with `wrangler d1 migrations apply`, never `d1 execute --file`, so the journal stays true. `060` and `061` are not safe to run twice.
- [ ] Back up production first: `npx wrangler d1 export adrian-website --remote --output backup-YYYY-MM-DD.sql`, kept off the repo.
- [ ] Apply to production with his typed yes: `npx wrangler d1 migrations apply adrian-website --remote`. Eleven files, listed above.
- [ ] Run the check again. It must print "Safe".
- [ ] Rehearse on a copy first: import the backup into a scratch D1, run the same commands there, run the check. Migrating a populated database has never been rehearsed (docs/rehearsal-2026-12-15.md says so).
- [ ] Stock and the registry are two records of one object (system audit, finding 6). Settle before real stock is counted in production.
- [ ] The preview's stock seed (`scripts/v2/preview-stock-seed.sql`) is never run on production. Production stock is only what Adrian counts.

### Stage 3 · Requests and purchases

Checkout is off on purpose (Adrian, 2 September: shipping origin and lead time depend on the piece and the buyer; a conversation answers better than a cart). So the purchase path at launch is: piece page, "Ask about this original", the request form, an email to the studio and a row in the database.

- [x] No request is lost when email fails. `/api/inquire` used to refuse before saving when the mail key was missing; it now saves the row first, then tries email, and tells the visitor to write directly if email could not go. Fixed by the system audit ([system-audit.md](system-audit.md), finding 3); `tests/inquiry-store.test.ts` also holds it when the mail service refuses.
- [ ] A studio screen for requests. The API exists (`/api/admin/inquiries`: list, mark replied or closed) and nothing shows it. Until it does, a request whose email failed sits unseen in the database. Smallest version: a list at `/admin/inquiries` with new first and "email not sent" marked.
- [ ] A copy to the visitor. Today the visitor gets a line on the page and nothing in their inbox. One short confirmation email, in his words, with what they asked about.
- [ ] One request form, in the version 2 frame. "Ask about this original" opens the old `/inquire` page with the old menu; "Commission a piece like this" opens the version 2 form. Both post to the same endpoint. Carry the purchase request (piece, size, price, availability, add-ons) into the version 2 conversation and send `/inquire` there.
- [ ] Spam. The only guard is a per-server memory counter (5 a minute per address), which resets whenever the server restarts. Add Cloudflare Turnstile (free, no puzzle for most people) to the request form, the door and the newsletter.
- [ ] Walk it for real on the preview: send a purchase request and a commission request, confirm the row, the email, the reply-to, and the availability recheck against a counted original.
- [ ] When checkout is wanted later: `todo/plans/shop-launch.md`. Not part of this launch.

### Stage 4 · Email

Mail goes out through Resend from `noreply@adrianrasmussen.com`: requests to the studio, the caretaker letters, invitations, sign-in and password mail.

- [ ] In Resend, confirm adrianrasmussen.com is a verified sending domain with SPF and DKIM passing, and add a DMARC record (start at `p=none` with a report address). Without these, letters to past caretakers land in spam.
- [ ] Set in the production Pages settings: `RESEND_API_KEY`, `RESEND_FROM_EMAIL`, `INQUIRY_TO_EMAIL`, `ARTIST_REPLY_TO_EMAIL`, `ARTIST_NOTIFY_EMAIL`.
- [ ] Send one of each kind to a Gmail, an Outlook and an iCloud address and read the headers.
- [ ] A welcome pressed on the preview can write to a real person (system audit, finding 5). The preview must not send mail to anyone but Adrian: give it no live mail key, or a key limited to his address.
- [ ] The letter to past caretakers is his to write (blueprint, "Past caretakers"). It is a stand-in today and must not be sent from production until he has.

### Stage 5 · One house

On version 2 these addresses still open in the old site's frame, with the old menu and footer: `/writings` (the menu calls it Journal), `/poetry`, `/inquire`, `/oracle`, `/privacy`, `/terms`, `/welcome`, the four series pages under `/creations/multidimensional-art/`, `/creations/illuminated-works`. A visitor who taps Journal lands in a different site and its menu leads back with different words. This is the largest visible gap.

- [ ] Give these pages the version 2 frame (menu and globe foot) and its ground. Their words and order stay as they are (R13). The series pages matter most for search: they hold the Universal Language copy and rankings.
- [ ] Since PR 233 the older public pages wear the version 2 bar and globe foot (`wearsV2Bar` in `components/v2/foundation/v2Paths.ts`). Recheck the list above against it.
- [ ] Journeys gap J13 ([journeys.md](journeys.md)): the series pages are a second catalogue beside All works. Proposed: keep the Universal Language page for search, and redirect the other series pages and Illuminated Works to All works with that series chosen. This changes the sitemap and the prerendered heads, and old addresses (flagged for review by CLAUDE.md).
- [ ] Once version 2 is live, hand Mandala Codes its list ([journeys.md](journeys.md), "What the Mandala Codes side needs", numbers 1 to 4).
- [ ] Decide the series pages' place: kept as they are in the new frame (recommended, they rank), or folded into All works with the series filter and redirected.
- [ ] The collector house (`/works`, `/viewing`, `/account`, `/qr`, `/collector`, `/door`) stays separate on purpose (R7). No change.
- [ ] The cart drawer is still mounted on every page with checkout off. Do not mount it while `shopEnabled` is false.
- [ ] Two "skip" links open every version 2 page ("Skip to main content", then "Skip to the page"). Keep one.

### Stage 6 · Content without stand-ins

The public build hides anything marked as a stand-in. What that leaves, room by room, from the rehearsal:

| Room | Public build today | Needed |
|---|---|---|
| Opening | Film, tag, five originals, doors. Every original reads "Confirm availability" | Stock counted (Waiting 3) |
| All works | 173 works, filters. "Available" filter is empty | Stock |
| Piece page | Price, size, story, family. "One of five at this size" | Count wording (Waiting 6) |
| Spaces, room view | Eight drawn rooms labelled Render | His ruling (Waiting 1) |
| Coming into form | Film and words; four of five stages have no picture | His sketch time-lapses and stage photographs, or the band shortens |
| Atlas | Globe with only the studio lit, an empty dream board, Feed the fire as a try-it | Production has no placements or dreams yet. Decide whether the dream board shows before the first dream |
| Commission | His words and both doors | Ready |
| About | His page | Ready |
| The door | Works; its lines and the letter are stand-ins | His words (Stage 4) |

- [x] No "Placeholder" label reaches the public. Feed the fire showed one; fixed. The rehearsal now fails if any does. (PR 234)
- [ ] Each row above is closed, or its part is taken off the public build on purpose.
- [ ] Take-apart: once the 3D model is final, the single layer pictures leave `public/` (P16). 66 of them are public today.

### Stage 7 · Search and old addresses

- [x] Missing addresses no longer look like real pages to search engines. The site answers every address with a 200, so `/anything` was indexable. Not-found pages and private addresses now say noindex. (PR 234)
- [x] Titles carry his name once. The opening read "Adrian Rasmussen | Bringing the Formless into Form | Adrian Rasmussen". (PR 234)
- [x] Home screen and browser icons exist (three files were missing and answered with the app). (PR 234)
- [x] The build writes the sitemap for its own mode. (PR 234)
- [ ] On launch day run `npm run sitemap` and commit it; `tests/sitemap.test.ts` fails until this is done, which is the reminder. Add `/atlas` to the version 2 routes in `data/v2/routeMeta.ts` so it has a prerendered head and a sitemap line.
- [ ] Old addresses. Kept and working: every Wix redirect, the oracle redirects to mandalacodes.com, `/collection`, `/gallery`. Two to tidy: `/shop`, `/cart`, `/checkout`, `/all-products` and `/product-page/*` redirect to `/shop`, which then hops in the browser to `/commission`; send them straight to `/creations` with a real 301. And `/gallery` was a permanent redirect to `/creations` for years, so browsers that cached it will not see Spaces until their cache clears; nothing to do, worth knowing.
- [ ] No address that exists on the live site today is missing on version 2. Checked by route table on 16 December: none is. Recheck from the live sitemap (196 addresses) against the public build before the switch.
- [ ] Each version 2 room shares with its own picture. Today every new room shares the same home image.
- [ ] Search Console: submit the new sitemap after launch and watch coverage for two weeks.
- [ ] Preview hosts stay out of search (`public/_headers`, and the script at the top of `index.html`). Confirmed present.

### Stage 8 · Legal and privacy

The privacy page (last updated March 2026) says the site collects a name and an email and uses no analytics. Version 2 does much more, and the page must say so before launch:

- Accounts (email, password or Google sign-in), shared with mandalacodes.com.
- Requests are stored, not only emailed.
- A caretaker's record: name, the city they choose to show, photographs, their dream and garden answers, and what they paid (private).
- Birth date, time and place, shown to nobody (A4).
- What is public and what is not: a dream that shines and a city on the globe are public by the caretaker's own choice; a name and a city never join unless both were opened (A3).
- The door: someone without an account sends photographs and a story.
- Cloudflare Web Analytics (no cookies, no personal profile). The page currently says there is none.
- Who processes it: Cloudflare (hosting, database, files), Resend (email), Kit (newsletter), Google (sign-in), Stripe (only when checkout opens).
- How to have it removed, and what cannot be removed (a plate number and the fact of a registration, G24).

- [ ] A way to forget someone. The privacy page promises deletion on request and nothing in the studio can do it (system audit, finding 9). Needed before the page can honestly say so.
- [ ] Adrian approves a rewritten privacy page (Waiting 2). A draft can be written from the list above in his plain voice in one sitting.
- [ ] Terms: the "Purchases" section describes Stripe checkout, which is off; it should describe request, invoice and made-to-order terms, and returns. "Most pieces ship internationally from the studio" should match the real shipping picture.
- [ ] Both pages set text at the 500 step of the wood scale, which fails contrast on the light ground (D5).
- [ ] No cookie banner is needed while the site sets only sign-in cookies and uses cookieless analytics. This changes if a marketing pixel is ever added.

### Stage 9 · Images and media

Photographs and film live in R2 (`adrian-website-media`) and are served and resized by the media Worker on `adrianrasmussen.com/media/*`, cached for a year. The Worker is deployed by hand, not by merging.

- [ ] Confirm the deployed media Worker is the version in `workers/media.js` on `v2` (deploy with `wrangler deploy -c wrangler.media.toml` if not).
- [ ] Every catalogue image answers. `live-artwork-media.yml` checks this for the live site; run it against the version 2 catalogue before the switch (version 2 shows 173 works).
- [ ] The opening film is one MP4. Confirm it answers range requests through the Worker, has a poster frame, and never autoplays with sound.
- [ ] Version 2's own files in `public/v2` are 14 MB and ship with every deploy. Fine for Pages. The globe's `earth.jpg` is 834 KB and loads on every page through the globe foot; a WebP at the same size is about a quarter of that.
- [ ] Renders in `public/v2/renders` ship in the build even when hidden. If the ruling is "no renders at launch", remove them from the public build, not only from the page.

### Stage 10 · Speed

Measured on the public build, phone-sized screen, 16 December (compressed sizes): shared script 105 KB, styles 35 KB, fonts 79 KB. That is a good base.

- [ ] The opening also loads the 3D library (133 KB compressed), the take-apart model (739 KB) and the globe texture (834 KB) before any scrolling. Load the 3D scene and its model only when the take-apart nears the screen, and never on a phone with data saver on.
- [ ] Budgets to hold, checked on a mid-range phone over 4G: opening shows its first frame within 2.5 seconds, total first load under 1.5 MB before scrolling, no layout jump when the film appears.
- [ ] Add the budgets to CI (Lighthouse on the public build of `/`, `/creations`, one piece page, `/atlas`).
- [ ] The Chinese serif font is requested from Google on every page for glyphs that only the old oracle pages used. Load it only where it is used.

### Stage 11 · Errors and watching

- [x] The error page speaks to a visitor. It was red monospace with a "Return to Admin" link; it is now in the site's colours with "Try again" and a way home. 
- [x] A tab left open across a release recovers by itself. After a deploy the old build's files are gone and the next room failed to load; the page now reloads once, and only once.
- [x] Every room opens with every API down (the rehearsal runs that way). The Atlas says "could not be read right now" instead of breaking.
- [ ] Nothing tells anyone when production breaks. Add one: Cloudflare's notification for Pages deploy failures and for a spike in 5xx on `/api/*`, to his email.
- [ ] Analytics: Cloudflare Web Analytics is switched on in the dashboard, not in code. Confirm it is on for adrianrasmussen.com after the switch, and add two counted events (request sent, door completed) so the launch can be judged.
- [ ] The rate limiter lives in server memory. Move it to the shared allowance (already bound) or to Turnstile (Stage 3).

### Stage 12 · Settings in Cloudflare, production

The preview has its own database and buckets (`[env.preview]` in `wrangler.toml`). Production needs these present before the switch. Names only; values live in Infisical and the Pages dashboard.

- [ ] Mail: `RESEND_API_KEY`, `RESEND_FROM_EMAIL`, `INQUIRY_TO_EMAIL`, `ARTIST_REPLY_TO_EMAIL`, `ARTIST_NOTIFY_EMAIL`.
- [ ] Sign-in: `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `ADMIN_EMAILS`, `PUBLIC_SITE_URL`.
- [ ] New with version 2: `CARETAKER_DOOR_SALT` (the door), `CARETAKER_PASSING_SECRET`, `COLLECTOR_LETTERS_SERVICE_KEY`.
- [ ] Registry (already live): the `REGISTRY_*` and `OWNERSHIP_CODE_*` values, the three R2 buckets, the `SHARED_ALLOWANCE` binding.
- [ ] Never set `VITE_ART_EXPERIENCE` on production. The switch is the one line.
- [ ] `www` redirects to the bare domain, and http to https, at Cloudflare.

### Stage 13 · Launch day

In this order. Each step can be undone except where it says so.

1. `main` merged into `v2`; all suites green, including `npm run test:launch`.
2. Production backup taken (Stage 2).
3. Migrations applied to production with his typed yes; the check prints "Safe". One way only in the sense that tables now exist; they are inert until the switch.
4. Settings present (Stage 12); one request and one letter sent from a production preview build to prove mail.
5. Take down the pass-through at `/v2`: `npx wrangler delete -c wrangler.v2.toml`. Left up, it would answer for version 2's own files.
6. Pull request `v2` into `main` with `V2_LAUNCHED = true` and the regenerated sitemap. Cloudflare deploys on merge.
7. Within ten minutes: open the twelve rooms on a phone, send one real request, sign in, open one caretaker piece page, open `/qr/1` (the QR redirects are permanent and must not have moved).
8. Submit the sitemap in Search Console.

**Rollback.** Set `V2_LAUNCHED` back to `false` on `main` and merge. The old site returns exactly as it was; the new tables stay and hurt nothing; requests made in between are in the `inquiries` table. Cloudflare Pages can also roll back to the previous deployment in one click, which is faster than a merge.

## What this review changed

- PR 234: the switch, the rehearsal, search fixes, titles, icons, sitemap in the build, the Feed the fire label.
- The follow-up: the database check, a second test that a refused email never loses a request, the error page and the stale-tab reload, and this plan.

## What it did not do

It did not touch `main`, the production database or any production setting. It did not read production: the state of production's migrations is unknown until the check in Stage 2 is run from the Mac. Images could not be loaded from the review machine (the media host is not reachable from it), so image delivery was read in code and not seen.
