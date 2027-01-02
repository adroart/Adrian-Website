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

Reviewed 16 December 2026, again on 24 December 2026 with a full rehearsal in a private copy ([what was run](#the-rehearsal-of-24-december-2026)), and on 25 December with the live site's own code and a database shaped like the live one ([what was run](#the-practice-launch-of-25-december-2026)).

On 2 January 2027 Adrian asked for the full launch, and the list below was gone through again ([what changed](#the-review-of-2-january-2027)).

This plan is about the launch. Its companion, [the system audit](system-audit.md), is about the data and caretaker systems underneath; its open findings 5 to 9 are part of launch and are named in the stages below.

## Where it stands, in one paragraph

Version 2 is ready to be switched on as a site: every public page opens at desktop and phone size, every address on the current site still leads somewhere, requests and sign-in work, and the switch and the way back were both tried. What stands between it and launch now is mostly not building. It is the list below.

## Until then: adrianrasmussen.com/v2

Since 23 December 2026 (H20) version 2 has an address on the live domain, beside the current site. `workers/v2-mount.js` passes `/v2` and `/v2/*` through to the `v2` branch's preview, so a merge into `v2` shows there within minutes. It is a preview: stand-ins show, the preview database is used, and every answer says noindex. Deploy with `npx wrangler deploy -c wrangler.v2.toml`; it changes only when that file does.

For anyone building on `v2`: write addresses from the root as always (`/creations`, `/api/...`). `utils/v2/mount.ts` moves links and requests under `/v2`. The one thing it cannot move is `window.location.href = '/x'`; write `withMount('/x')`.

It must come down before the switch, because version 2 keeps its own files under `/v2/` (Stage 13).

## Waiting on Adrian

In the order they are needed. Only 2 to 4 hold the launch.

1. **Rendered rooms at launch.** Answered 24 December: they go public, marked "Render" (P2, R14).
2. **The privacy page and the terms.** What each must cover is listed in [Stage 8](#stage-8--legal-and-privacy). The words are his.
3. **Yes to the live database.** First to read it, then to back it up and add version 2's tables (Stage 2). Two separate yeses.
4. **Which mailbox receives requests.** They go to his personal Gmail unless `INQUIRY_TO_EMAIL` is set. Every page says hello@adrianrasmussen.com. He agreed to hello@ on 24 December; move requests there once he confirms mail to it arrives. Checked 25 December: mail from outside senders to hello@ does arrive. He said yes to the switch the same day; the default address in `functions/api/inquire.js` is now hello@.
5. **Stock.** S2: until he counts a piece it reads "Confirm availability". The site can launch like that.
6. **Yes to one small fix on the live site.** `www` going to the bare address (Stage 12). The film on the home page was the other: he said yes and it was fixed on 25 December (Stage 9).
7. **The count wording** on a piece page ("One of five at this size"). Rulings conflict 16. The proposed words are in use; he can change them.
8. **The app icon.** Answered 25 December: the dandelion (rulings D23).

## The checklist

### Stage 1 · The switch

- [x] One switch, read the same way by the page, the build and the server. `utils/v2/launch.ts`, `V2_LAUNCHED`. Before this, launching needed three settings to agree, and the obvious way to set them would have shown every placeholder to the public. `tests/v2-launch-switch.test.ts`. (PR 234)
- [x] A way to see the public build before launch. `VITE_ART_EXPERIENCE=live npm run build` builds version 2 with no stand-ins. (PR 234)
- [x] A rehearsal that fails loudly. `npm run test:launch` opens every room of the public build with every API down and checks: no placeholder or creation list code, one heading, its own title and description, the right canonical address, private addresses hidden from search, no page error, every menu word opens a room. 25 of 25 pass on 16 December. (PR 234)
- [x] Bring `main` into `v2`. Done 23 December 2026 (11 commits). Again on 25 December (six changes). Again on 2 January 2027 (three changes). Do it again after every change to `main`, so launch day is a clean merge.
- [x] Launching does not break its own checks. Three unit tests and the browser smoke suite described the old site and would have refused the launch pull request. They now follow the switch, and a new test holds that the switch and the sitemap change together. (24 December)
- [ ] CI runs type checks, unit tests and the browser smoke suite. Once the switch is on, the smoke suite runs the launch rehearsal by itself. `npm run test:launch` before that, `npm run test:v2` and `npm run test:e2e` run by hand; seven `test:v2` tests fail on `v2` itself (23 December).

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

  The journal ends at `051_invoice_quote_source.sql`. That was 16 December. Files have been added since: on 24 December the run is twenty-three files, `052` to `073`. Note that 052 (the living record) goes in with them: it was held back until now and the keeper rollout flag stays off.

  **Preview** (`adrian-website-preview`): 63 journal rows, 109 tables. It holds everything, but 056 to 061 were applied by hand. 060 and 061 cannot run twice, so a blind apply there is not safe until their six names are recorded in its journal.
- [x] The preview's journal tells the truth up to `072` (24 December, `071` and `072` applied with `migrations apply` after a backup). `073` came after and is still to be applied there.
- [x] Two `inquiries` tables. `main` has its own `056_inquiries.sql` with other columns. Rehearsed: if production has that table, the run stops at `058` with half the files applied. The check used to call that database safe; it now says so and stops. What to do then is in [scripts/v2/launch-inquiries-carry-over.md](../scripts/v2/launch-inquiries-carry-over.md): move the old table aside, apply, carry every old request over. `tests/launch-inquiries.test.mjs`. **Whether production has that table is still unknown.** The check answers it.
- [ ] From now on apply with `wrangler d1 migrations apply`, never `d1 execute --file`, so the journal stays true. `060` and `061` are not safe to run twice.
- [ ] Back up production first: `npx wrangler d1 export adrian-website --remote --output backup-YYYY-MM-DD.sql`, kept off the repo.
- [ ] Apply to production with his typed yes: `npx wrangler d1 migrations apply adrian-website --remote`. Twenty-three files, `052` to `073`.
- [ ] Run the check again. It must print "Safe".
- [ ] Rehearse on the real backup first: import it into a scratch D1, run the same commands there, run the check. The commands were rehearsed on 24 December on a local database built from the migrations, with and without the old `inquiries` table. Not yet on a copy of his real data.
- [ ] Stock and the registry are two records of one object (system audit, finding 6). Settle before real stock is counted in production.
- [ ] The preview's stock seed (`scripts/v2/preview-stock-seed.sql`) is never run on production. Production stock is only what Adrian counts.

### Stage 3 · Requests and purchases

Checkout is off on purpose (Adrian, 2 September: shipping origin and lead time depend on the piece and the buyer; a conversation answers better than a cart). So the purchase path at launch is: piece page, "Ask about this original", the request form, an email to the studio and a row in the database.

- [x] No request is lost when email fails. `/api/inquire` used to refuse before saving when the mail key was missing; it now saves the row first, then tries email, and tells the visitor to write directly if email could not go. Fixed by the system audit ([system-audit.md](system-audit.md), finding 3); `tests/inquiry-store.test.ts` also holds it when the mail service refuses.
- [x] A studio screen for requests: `/admin/inquiries`.
- [x] A copy to the visitor. Someone who asks to buy a piece, or for a commission, gets Adrian's own first reply at once (W21, `todo/plans/first-reply.md`).
- [ ] One request form, in the version 2 frame. A purchase opens `/inquire`, which wears the version 2 menu but keeps the older form; a commission opens the version 2 form. Both work and both reach the studio, so this is polish.
- [x] A request keeps its story. The place a person typed for a commission was kept but missing from the studio email, and version 2 forgot which Mandala Codes card someone came from. Both now arrive. (24 December)
- [x] Spam. A lasting count per address in the database guards the request form and sign-in (`functions/api/_lib/signInLimits.js`), and the door and guest words have their own. Cloudflare Turnstile can be added later if machines still get through.
- [x] A request that is kept but whose email did not go out says so, on every form, and asks the sender to write too. (2 January)
- [x] Walked for real. In the private copy a purchase, both commission doors, a door letter with a photograph and a new account were each sent and found in the database. One commission email from the preview was delivered. Not walked: the recheck against a counted original.
- [ ] When checkout is wanted later: `todo/plans/shop-launch.md`. Not part of this launch.

### Stage 4 · Email

Mail goes out through Resend from `noreply@adrianrasmussen.com`: requests to the studio, the caretaker letters, invitations, sign-in and password mail.

- [x] adrianrasmussen.com sends through Resend, and its SPF and DKIM records exist (24 December).
- [ ] Add a DMARC record (start at `p=none` with a report address). There is none, and letters to past keepers are likelier to land in spam without it.
- [ ] Set in the production Pages settings: `RESEND_API_KEY`, `RESEND_FROM_EMAIL`, `INQUIRY_TO_EMAIL`, `ARTIST_REPLY_TO_EMAIL`, `ARTIST_NOTIFY_EMAIL`.
- [ ] Send one of each kind to a Gmail, an Outlook and an iCloud address and read the headers.
- [ ] A welcome pressed on the preview can write to a real person (system audit, finding 5). The preview must not send mail to anyone but Adrian: give it no live mail key, or a key limited to his address.
- [ ] The letter to past caretakers is his to write (blueprint, "Past caretakers"). It is a stand-in today and must not be sent from production until he has.

### Stage 5 · One house

- [x] The older pages (Writings, Poetry, Inquire, Oracle, Privacy, Terms, the series pages, Illuminated Works) wear the version 2 menu and globe foot. Their words are unchanged (R13).
- [ ] Journeys gap J13 ([journeys.md](journeys.md)): the series pages are a second catalogue beside All works. Proposed: keep the Universal Language page for search, and redirect the other series pages and Illuminated Works to All works with that series chosen. This changes the sitemap and the prerendered heads, and old addresses (flagged for review by CLAUDE.md).
- [ ] Once version 2 is live, hand Mandala Codes its list ([journeys.md](journeys.md), "What the Mandala Codes side needs", numbers 1 to 4).
- [ ] Decide the series pages' place: kept as they are in the new frame (recommended, they rank), or folded into All works with the series filter and redirected.
- [ ] The collector house (`/works`, `/viewing`, `/account`, `/qr`, `/collector`, `/door`) stays separate on purpose (R7). No change.
- [x] No cart drawer on version 2 while the shop is off, and one skip link instead of two. (24 December)
- [x] `/collector`, the keeper's screens with a pretend piece, opens on the preview only. (24 December)

### Stage 6 · Content without stand-ins

The public build hides anything marked as a stand-in. What that leaves, room by room, from the rehearsal:

| Room | Public build today | Needed |
|---|---|---|
| Opening | Film, tag, five originals, doors. Every original reads "Confirm availability" | Stock counted (Waiting 3) |
| All works | 173 works, filters. "Available" filter is empty | Stock |
| Piece page | Price, size, story, family. "One of five at this size" | Count wording (Waiting 6) |
| Spaces, room view | Eight drawn rooms labelled Render | Ready (his yes, 24 December) |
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
- [ ] On launch day run `npm run sitemap` and commit it; `tests/sitemap.test.ts` fails until this is done, which is the reminder. Rehearsed: 195 addresses become 204.
- [x] Every version 2 room, `/atlas` and `/studio` included, has its own head for search and shared links, and the rehearsal holds that it says what the page says. The series pages, Privacy and Terms were served the home page's head; fixed. (24 December)
- [x] Missing writings, poems, series and plates, and a keeper's own garden pages, now say noindex. (24 December)
- [x] Old addresses. All 195 in the current sitemap exist on version 2, and 77 older or private ones land where they should. The Wix shop addresses go straight to `/creations`, in one step. `/shop` goes there too while the shop is closed: take that line out of `public/_redirects` when `shopEnabled` turns true. (24 December)
- [ ] `/gallery` was a permanent redirect for years, so a browser that remembers it will not see Spaces there until its memory clears. Nothing to do, worth knowing.
- [x] Version 2's rooms share with their own picture. (24 December)
- [ ] Search Console: submit the new sitemap after launch and watch coverage for two weeks.
- [ ] Preview hosts stay out of search (`public/_headers`, and the script at the top of `index.html`). Confirmed present.

### Stage 8 · Legal and privacy

Adrian writes both (24 December: no AI writing). This is only the list of what each must cover, read from the code. It is not legal advice; someone who knows the law where he sells should read the result.

**The privacy page already covers** the inquiry form and that requests are kept, the newsletter, accounts, sessions, sign-in with Google or a code, saved collections, Resend, Kit, Stripe, Cloudflare, Zaraz, and how to ask for deletion.

**It does not yet cover:**

| What | What the site does |
|---|---|
| A purchase or commission request | Keeps the piece, size, place, budget and pieces held, beside name and email |
| The door for older pieces | Name, email, city, the story and up to four photographs, from someone without an account. Only the studio sees them |
| A keeper's piece | Name, chosen city or region, photographs, dream, garden answers, letters, and what they paid |
| Birth date, time and place | Asked of keepers who want it, shown to nobody (A4) |
| What becomes public | A dream that shines, a city on the globe, links: each only by the keeper's own choice (A3) |
| A keeper's links | Website and social accounts, off until ticked |
| The guest book at a piece's fire | Words from people with no account, public. Instagram and website shown beside them. The email is never shown and is used only after they confirm it |
| Who can take those words down | The keeper of the piece, and the studio |
| A scrambled fingerprint of the sender's address | Kept with guest words and door letters, to stop abuse |
| Letters | What a keeper is sent, and that a fire letter can be stopped in one tap |
| A backup email | For each keeper, and the links sent to it. Off today |
| The engraved codes | What scanning one opens, and that the code never dies |
| Held pieces, room settings and drafts | Kept in the visitor's own browser |
| Web analytics | Say so if Cloudflare Web Analytics is on. Not checked |
| Accounts shared with mandalacodes.com | One sign-in, two sites |
| Safe copies | Where backups of the records are kept, once they are switched on |
| How long each is kept, and what cannot be removed | A plate number and the fact of a registration (G24) |
| Children, visitors from other countries, and who to write to | Not mentioned anywhere |

**The terms must cover:**

- How buying really works: a request, a reply, an invoice. The page still says every purchase goes through Stripe on the site.
- Made to order: how long, deposit, changes, what happens if either side stops.
- Returns, and a piece that arrives broken. "All sales are final" may not hold for buyers in some countries.
- Where it ships from, who pays shipping, duties and insurance.
- What a keeper may do: pass a piece on, what the certificate and the code prove, a lost code.
- What people may write on a fire or the dream board, and who can take it down.
- Who owns the words and photographs people send, and what the site may do with them.
- Photographs of his work, and making things from it.
- Which country's law applies.

- [ ] Adrian approves both (Waiting 2). Drafts made from his answers of 24 December and from what the code keeps are in `components/PrivacyPolicy.tsx` and `components/Terms.tsx` since 2 January 2027. They are not legal advice. Still to add when the keeper's part opens: a keeper's records, birth details, letters and the backup email. Not stated: which country's law applies.
- [ ] Forgetting someone. The studio can erase a door letter or a request (`/api/admin/erasures`). It has no such button for an account, a keeper's record or a guest's words, though the page promises deletion of all of it. Lewd or abusive words can be taken down at `/admin/words` (G77), which hides them and does not delete them.
- [x] Both pages' small text passes contrast (the 600 step). (2 January)

### Stage 9 · Images and media

Photographs and film live in R2 (`adrian-website-media`) and are served and resized by the media Worker on `adrianrasmussen.com/media/*`, cached for a year. The Worker is deployed by hand, not by merging.

- [x] Confirm the deployed media Worker is the version in `workers/media.js` on `v2` (deploy with `wrangler deploy -c wrangler.media.toml` if not). It is, since 25 December.
- [x] Every catalogue picture loads: 183 checked on 24 December.
- [x] Films in version 2's own folder are sent in pieces when a browser asks. Safari asks for that and may refuse a film without it; Cloudflare Pages does not do it. `functions/v2/film/`, `tests/film-range.test.ts`. Not yet seen playing in a real Safari.
- [x] The three films kept with the pictures (the studio film at the head of the live home page, the Star Dance film on About, the programmed light film) are sent in parts since 25 December: Adrian said yes and `workers/media.js` was deployed (version 60a76243; the one before, to go back to, is 9fc90602). Apple's own player on a Mac refused all three before (-11850) and plays all three now, on the live site and on version 2, and 183 of 183 pictures answer as they did. Not yet seen on an iPhone. **Deploy the media Worker only from `v2`: `main` still has the older file, which breaks the films again.** The trial copy `adrian-website-media-trial` can be deleted in Cloudflare.
- [ ] Version 2's own files in `public/v2` are 14 MB and ship with every deploy. Fine for Pages. The globe's `earth.jpg` is 834 KB and loads on every page through the globe foot; a WebP at the same size is about a quarter of that.
- [ ] Renders in `public/v2/renders` ship in the build even when hidden. If the ruling is "no renders at launch", remove them from the public build, not only from the page.

### Stage 10 · Speed

Measured on the public build, phone-sized screen, 16 December (compressed sizes): shared script 105 KB, styles 35 KB, fonts 79 KB. That is a good base.

- [ ] The opening also loads the 3D library (133 KB compressed), the take-apart model (739 KB) and the globe texture (834 KB) before any scrolling. Load the 3D scene and its model only when the take-apart nears the screen, and never on a phone with data saver on.
- [ ] Budgets to hold, checked on a mid-range phone over 4G: opening shows its first frame within 2.5 seconds, total first load under 1.5 MB before scrolling, no layout jump when the film appears.
- [ ] Add the budgets to CI (Lighthouse on the public build of `/`, `/creations`, one piece page, `/atlas`).
- [x] No page asks Google for a font. The Chinese serif was used nowhere. (2 January)

### Stage 11 · Errors and watching

- [x] The error page speaks to a visitor. It was red monospace with a "Return to Admin" link; it is now in the site's colours with "Try again" and a way home. 
- [x] A tab left open across a release recovers by itself. After a deploy the old build's files are gone and the next room failed to load; the page now reloads once, and only once.
- [x] Every room opens with every API down (the rehearsal runs that way). The Atlas says "could not be read right now" instead of breaking.
- [ ] Nothing tells anyone when production breaks. Add one: Cloudflare's notification for Pages deploy failures and for a spike in 5xx on `/api/*`, to his email.
- [ ] Analytics: Cloudflare Web Analytics is switched on in the dashboard, not in code. Confirm it is on for adrianrasmussen.com after the switch, and add two counted events (request sent, door completed) so the launch can be judged.
- [x] The rate limiter no longer lives only in server memory (Stage 3).
- [x] Anyone can leave words on a piece and they show at once (G89), so the studio is told by email, at most five times a day, with the way to `/admin/words`. (2 January)

### Stage 12 · Settings in Cloudflare, production

The preview has its own database and buckets (`[env.preview]` in `wrangler.toml`). Production needs these present before the switch. Names only; values live in Infisical and the Pages dashboard.

- [ ] Mail: `RESEND_API_KEY`, `RESEND_FROM_EMAIL`, `INQUIRY_TO_EMAIL`, `ARTIST_REPLY_TO_EMAIL`, `ARTIST_NOTIFY_EMAIL`.
- [ ] Sign-in: `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `ADMIN_EMAILS`, `PUBLIC_SITE_URL`.
- [ ] New with version 2: `CARETAKER_DOOR_SALT` (the door), `CARETAKER_PASSING_SECRET`, `COLLECTOR_LETTERS_SERVICE_KEY`.
- [ ] Registry (already live): the `REGISTRY_*` and `OWNERSHIP_CODE_*` values, the three R2 buckets, the `SHARED_ALLOWANCE` binding.
- [ ] Never set `VITE_ART_EXPERIENCE` on production. The switch is the one line.
- [x] http goes to https (24 December).
- [ ] `www` answers with the whole site instead of sending people to the bare address. Add a redirect rule at Cloudflare (Waiting 6).

### Stage 13 · Launch day

In this order. **Yes** marks a step that needs Adrian's own yes on the day. The rest can be done without asking.

| | Step | Yes | Can it be undone |
|---|---|---|---|
| 1 | Bring `main` into `v2` and run every suite, `npm run test:launch` included. The live site keeps moving: on 25 December it had six changes version 2 lacked | | Yes |
| 2 | See that the shared allowance is up (`i64os-quota-guard`, binding `SHARED_ALLOWANCE`). When it cannot be reached the site opens, but sign-in, requests, shared invoices and the globe all answer 503 | | |
| 3 | Read the live database with `npm run db:preflight -- adrian-website` | **Yes** | It changes nothing |
| 4 | Back it up (Stage 2) | **Yes** | It changes nothing |
| 5 | Add version 2's tables. If the check said clash, follow [the carry-over](../scripts/v2/launch-inquiries-carry-over.md). The check must then print "Safe" | **Yes** | The tables stay. The old site works with them |
| 6 | Settings present (Stage 12). Prove mail with one request and one letter to himself | **Yes**, for changing settings | Yes |
| 7 | Take down the pass-through at `/v2`: `npx wrangler delete -c wrangler.v2.toml`. Left up, it answers for version 2's own files | **Yes** | Yes, deploy it again |
| 8 | Merge the pull request `v2` into `main` with `V2_LAUNCHED = true` and the new sitemap (`npm run sitemap`). Cloudflare deploys it. **This is the launch** | **Yes** | Yes, see below |
| 8b | Works added in Studio before launch (`/admin/new-work`) are in the preview's store, not the live one. Copy `added-works/`, and `piece-stories/` (the stories given at `/admin/piece-story`), from the preview bucket to the live one (binding `ARTWORK_REGISTRY_BACKUP`), or add them again in the live Studio | **Yes** | Yes, take each one off in Studio |
| 8c | Words people left at `/v2` before launch are in the preview's database, not the live one. Carry the real ones over, as written under [Words left before launch](#words-left-before-launch). Step 7 has already stopped new ones, so none is missed | **Yes**, after he has seen the list | Yes: they are new rows, and the studio can take any down |
| 9 | Within ten minutes: the twelve rooms on a phone, one real request, sign in, an old shared invoice, one registered piece, `/qr/1` | | |
| 10 | In the studio, prove recovery once more for every registered piece (`/admin/pieces`). Proofs made before 25 December are tied to an older release and no longer count. Until then nobody can take that piece | | |
| 11 | Submit the sitemap in Search Console | **Yes** | Yes |

**The keeper's part is a second switch.** Launching does not open it. `livingLegacy` and `pieceIsKey` in `launchFlags.ts` are off, so keeping a piece, the garden and passing on stay closed on the launched site. Open both together, on another day, with his yes. Until then press no "Welcome this piece" on the studio's door screen: the person would get a link to screens that are still closed. Their letter is kept and can wait.

<a id="words-left-before-launch"></a>
**Words left before launch.** People can already leave words at `adrianrasmussen.com/v2`: lines in the guest books and, on 29 and 30 December 2026 only, a feeling on the opening's Metamorphosis (that box is gone since, canon G88, but its words are kept). They were told the words live with the piece, so they must not stay behind. The preview's database also holds samples and test words, so this is never a blind copy.

1. Back up the preview's database, then read `piece_wall_posts` with `piece_wall_guests` beside it. This changes nothing.
2. Leave out samples, test words, anything taken down, and any line written on a piece known only to the preview (`artwork_id` starting `AR-`, unless that same code is registered live). Show Adrian the rest, word for word. He says which are real.
3. Copy the chosen rows into `adrian-website`, ids and dates unchanged, first words before answers, in this order: `piece_wall_posts`, then `piece_wall_guests`, then `piece_wall_guest_ways`. An answer goes only if the words it answers go. A guest can still take their words down from the same phone, because their mark is made from their phone and not from the site's settings.
4. Words written while signed in, words a guest later took into an account (`guest_words_claims`) and lines added to them (`words_added`) belong to an account in the preview's database. Move them only for a writer who has an account on the live site with the same email, under that account's id. Otherwise keep them in the backup and list them for Adrian.
5. Leave behind `piece_wall_letters` (it only slows floods), `piece_wall_flags` (settle these before step 2), `piece_wall_keeper_removals`, `piece_wall_link_removals`, `piece_fires` and `fire_letters` (all tied to pieces kept on the preview).
6. Count both sides, then read the words in the guest books on the launched site on a phone. The opening shows no words any more (G88); any left on Metamorphosis are read on its own page, under Its words (G89).

Requests and door letters sent at `/v2` are in the preview's database too (`inquiries`, `caretaker_door_requests` and `caretaker_door_request_details`). Read them in the preview's studio before step 7 and answer what is open, so nobody's note is lost. 

The script (2 January 2027) does 2 to 4: `node scripts/v2/launch-words.mjs list --out <private folder>` reads both databases, changes nothing, and writes the list to show him; `... write --out <same folder> --keep id,id` writes the SQL for the ones he chose, which then runs with his yes. `tests/launch-words.test.mjs`.

**The way back.** Two ways, both fine for the database, which stays as it is.

- Fastest: Cloudflare Pages, roll back to the deployment before. It runs the old code, which cannot write into version 2's requests table, so requests then arrive by email only. Use it to stop trouble, then do the next.
- Proper: set `V2_LAUNCHED` back to `false`, regenerate the sitemap and merge. The old site returns, and requests are kept as well as emailed.

Tried on 24 December: with the switch back off, the old pages, titles and 195 address sitemap returned and its browser checks passed. The new redirects stay, so `/shop` keeps going to `/creations`.

## The practice launch of 25 December 2026

On private copies only. The live site's own code (`main`) filled a database shaped like the live one: 51 journaled files, three run by hand, and the old requests table in the way. Then the steps above, then version 2 with the switch on, then the old code again on the new tables.

| Tried | What happened |
|---|---|
| Database steps | The check stopped the run at the old requests table. After the carry-over: safe, about 16 seconds, every old request there |
| People from before | Still signed in; an old password works; their profile, a shared invoice and a private viewing open |
| Old addresses | All 195 in today's sitemap answer in place; 36 older ones and the piece codes land somewhere |
| Requests | Personal, spaces, a purchase and a door letter each kept, also with no mail service. 30 at once: 30 kept |
| A busy moment | About 3,200 page openings in 12 seconds from 40 visitors at once: none failed, half under 0.2 seconds. This says the code holds, not how fast Cloudflare is |
| The keeper's part, switched on | A piece registered on the old site was checked again, kept, and passed to a new keeper |
| The way back | The old code reads everything. Requests are not kept there, as said above |

**Found and fixed:** version 2 lacked six changes from the live site, the preview for shared invoice links among them. Every release of the site cancelled the recovery proof of every piece, so no keeper could take one until the studio had checked it again; a proof now lasts until the recovery code itself changes.

**Not covered:** real mail, his real data, a real iPhone, and the shared allowance itself, which the copy ran without.

**Tried again later on 25 December**, on private copies, with version 2 as it was at 14:14 UTC (8d466489) and `main` (9b9a7254) brought in. Every database file through 074 ran in order over the live-shaped copy in about 21 seconds, 073 and 074 included, and those two can be run twice. The switch, the old addresses, old sign-ins, the keeper's part and the way back behaved as in the table. Two things would have stopped the launch pull request, and are settled in the same change as this note: `main` and `v2` each had their own way to recover from a page file missing during a publish (`main`'s is kept), and one launch check expected the Atlas title to be seen on a phone, where it is now kept for screen readers.

<a id="the-review-of-2-january-2027"></a>
## The review of 2 January 2027

- `main` brought in: three changes, two of them in the request form.
- With the switch on, one unit test and one launch check would have refused the launch pull request. Both now follow what the site does.
- Links kept from `/v2` lead to the same page without it after launch (`public/_redirects`, `tests/launch-day-links.test.ts`).
- The words left before launch have their script.

## The rehearsal of 24 December 2026

In a private copy, built from `v2` with the switch on. No live setting, database or page was touched.

- 204 public pages at desktop and phone size: none missing, none wider than the screen, no page errors, one heading each.
- 77 old and private addresses.
- The whole unit suite, and 78 browser checks with the switch on; the old site's 12 with it off.
- The database run, twice, on a local database: clean, and with the old `inquiries` table in the way.
- Real requests, a door letter with a photograph, an account made and signed in to.

Not covered: a real Safari or iPhone, the poems' sound (no music in the copy), the newsletter, a copy of the real database, and speed.

## What the first review changed

- PR 234: the switch, the rehearsal, search fixes, titles, icons, sitemap in the build, the Feed the fire label.
- The follow-up: the database check, a second test that a refused email never loses a request, the error page and the stale-tab reload, and this plan.

## What it did not do

It did not touch `main`, the production database or any production setting. It did not read production: the state of production's migrations is unknown until the check in Stage 2 is run from the Mac. Images could not be loaded from the review machine (the media host is not reachable from it), so image delivery was read in code and not seen.
