# Collector registry rehearsal, 2026-12-15

An end-to-end run of the collector registry on an isolated local backend, with the real Pages Functions of this repo (base commit `6c759ca`, `origin/main` at the time). Everything is synthetic and local. Nothing touched production: no `--remote` command, no real email, no payment, no deploy, no committed flag change.

## What was run

| Piece | What it is |
| --- | --- |
| `scripts/rehearsal-chain.mjs` | Builds a throwaway git worktree, flips `livingLegacy` to true there only, applies every migration to a fresh local D1, starts `wrangler pages dev` (workerd, local D1 and R2) and drives the real HTTP functions with `fetch`. |
| `scripts/rehearsal-browser.mjs` | Builds the frontend in that same worktree, serves it on a copy of the local state taken just before parts A and B (so the newest registered row is still the piece of checks 2 to 7) and walks `/admin/rehearsal` with Chromium (Playwright). |
| `scripts/rehearsal-passing.mjs` | Parts A and B (passing a piece, and a practice sale), driven by the chain script with its helpers. |
| `scripts/rehearsal-cross-site.mjs` | Cross-site rehearsal. Runs the lighting site's registry modules and the Mandala Codes "Your pieces" handler, read from `origin/main` of the local clones, against the same local database. Needs `/home/claude/LED-Programming` and `/home/claude/mandalacodes`; skips itself ("not run") when either is absent. |

Commands (from the repo root, on a machine with `node` 22+ and the repo's `node_modules`):

```
REHEARSAL_KEEP=1 node scripts/rehearsal-chain.mjs     # npm run rehearsal  (without KEEP the worktree is removed)
node scripts/rehearsal-browser.mjs                    # npm run rehearsal:browser, needs the kept worktree
```

Secrets are random per run and live only in a `.dev.vars` inside the throwaway worktree (`/home/claude/rehearsal-run/tree`). The committed `launchFlags.ts` still says `livingLegacy: false`; check 0 asserts it on every run. Local database file after the last run:
`/home/claude/rehearsal-run/state/v3/d1/miniflare-D1DatabaseObject/bef183b7c99286283af3bc98356f69faac44dd3850429c959dbd8a906e3c4d56.sqlite`
(the machine-readable results are `report.json` and `browser-report.json` next to it).

Result words: **pass**, **fail**, **finding** (a real behaviour that was observed and recorded, not fixed), **not run**.

## Numbered checks

Chain run: 166 pass, 0 fail, 2 findings, 5 not built, 3 not run after the passing rules (157 pass, 6 findings, 4 not built before them; it was 88 pass before parts A and B were added; F1 and F2 fixed, F3 fixed, see below). Browser walk: 14 pass, 0 fail, 0 findings. A first draft of the script failed 20 and later 1 to 2 checks; every one of those was my expectation being wrong (artwork id shape, the recovery qualification step, an admin-only response that returns the code by design, the replay reveal), not a code defect, and each was corrected against the real behaviour. They are not counted as defects below.

| # | Check | Result | Detail |
| --- | --- | --- | --- |
| 0 | Committed `launchFlags.ts` keeps `livingLegacy: false` | pass | asserted at the start of every run |
| 1 | Every migration applies, in order, to a fresh empty local D1 | pass | 61 of 61 files applied, 101 tables, 0 failures, journal has 61 rows. `052_living_record.sql`, `053_piece_lights.sql` and `054_staff_members.sql` each applied. Applied with `wrangler d1 migrations apply DB --local`, which is the same journal mechanism as production |
| 2 | Issue a clearly marked non-production identity through the real issuance API | pass | `POST /api/admin/register-artwork` with a `ZZ-901` "NON-PRODUCTION Rehearsal Piece" returns 201, an `AR-XXXXXXXX` public code, an Ownership Code, identity backup `verified`, a Piece Record `generated`. Refused 403 `registry_locked` for an admin who has not unlocked. Identity and plate recovery copies download and verify (`verify-recovery`), `prepare-plate` returns 201 to the unlocked admin and 403 to a non-admin. The Ownership Code is returned only to the unlocked admin |
| 3 | Register a synthetic person as keeper: wrong code, already registered piece, second claimant, safe retry (flag on at runtime) | pass | Before recovery qualification even the true code is refused 409 `identity_recovery_not_qualified`. Wrong code 403 `code_mismatch`. Unissued public code 404 `not_registered`. True code binds keeper A (200). Same keeper again is idempotent with the same `claimedAt`. Second issuance of the same unique edition 409 `registration_conflict`. Same idempotency key replays inside the active unlock (200, same codes, audited) and reveals nothing without the unlock (403). Second person: wrong code 403, true code 202 `claim_requested` (steward unchanged, A still `byYou`), retry 202. Plate activated and the public lineage then shows `issued, first_bound, activated` with no email or name in it. A plateless second identity (`ZZ-902`) also qualifies and binds |
| 4 | Privacy, four consent combinations, public feeds after each | pass | Defaults are private ring, city off, no name sharing, and the public identity reads `private` with no city and no `placedBy`. Combo 1 private/anonymous: private. Combo 2 city/anonymous: city at the curated city point (`denpasar-id`, -8.65 / 115.2167), no name. Combo 3 private/name preference: stays `private`, name nowhere public. Combo 4 city/named: city plus `placedBy` equal to the chosen name. Withdrawing the city with the name preference kept removes both location and attribution. Across all of them `/api/atlas` and `/api/registry/:code` never contained an email, the Ownership Code, the private display-location text, the keeper's birth coordinates or birthplace label, or the name (except `placedBy` in combo 4). Five rows landed in `collector_consent_history` (combo 1 equals the defaults and writes none). A non-keeper cannot change the piece's privacy |
| 5 | Light: row in `piece_lights`, visible on all three routes, keeper hides it, non-keeper cannot | pass | Row inserted the way the lighting site writes it. `light` `{name, colors, updatedAt}` appears on `/api/registry/:code`, on the identity in `/api/atlas`, and on `GET /api/keeper/piece` for the keeper with `hidden:false`; a non-keeper's `keeper/piece` carries no light. Non-keeper `POST /api/keeper/light` 403 `not_your_piece`, anonymous 401, a plate you do not keep 403. Keeper hide: 200, the light vanishes from the registry and the atlas, the keeper still sees it with `hidden:true`; show restores it |
| 6 | Staff: add, list, remove with an env admin and a table admin on this database | pass | Anonymous 401, signed-in non-admin 403. Env admin lists the `ADMIN_EMAILS` entry as fixed and no table rows. Adds a table admin and a worker (200). Bad role and bad email 400. The table admin, who is not in `ADMIN_EMAILS`, can then list staff (200); the worker still gets 403. A table admin cannot remove or demote themselves (409). Remove worker 200, remove again 404. Env admin removes the table admin and their access ends on the next request (403). The row is kept with `removed_at` set |
| 7 | QR and public code resolve the exact artwork and edition before and after registration; Ownership Code never in a URL or non-owner response | pass | `/qr/AR-…` 302 to `/works/ZZ-901?instance=AR-…&ref=qr` before any keeper and again, identical, after the bind. An unissued `AR-ZZZZZZZZ` is 404. `/api/registry/:code` returns the same artwork id and edition. The Ownership Code is absent from the QR Location, from every response a non-owner or anonymous caller can read, from the wrangler server log of the whole run, and from every table of the database in clear text (verifier and encrypted envelope only) |
| B | Browser walk of `/admin/rehearsal` | pass | Chromium, real frontend build with the flag on in the worktree only, signed in as a table admin (a `staff_members` admin row), registry unlocked. The rail renders, step 1 reads the newest real row from `/api/admin/pieces`, "This is the rehearsal piece" confirms it, and the rail reads back from the real API: steps 1, 2, 5 and 7 done, step 3 next, steps 4, 6 and 8 waiting, none disabled. An anonymous QR scan on a phone-width viewport lands on `/works/ZZ-901?instance=…` and reads registered. No uncaught page errors. Not driven by the browser: the registration ceremony, the plate wizard and the claim screens themselves (the equivalent steps were run through their HTTP endpoints in checks 2 and 3), and the archive download (step 8) |

Screenshots (local, synthetic): `/mnt/project-files/connected-accounts/rehearsal/`, `01-rehearsal-rail-start.png`, `02-rehearsal-piece-confirmed.png`, `03-rehearsal-rail-readback.png`, `04-admin-pieces-desk.png`, `05-works-page-signed-in-as-admin.png`, `06-qr-scan-anonymous-phone.png`, `07-plateless-held-piece-reads-registered.png`.

## Defects and findings

No existing test was weakened or skipped and locked collector wording was not touched. F1 and F2 are fixed on this branch (see each entry); no other defect was fixed here.

**F1. A held identity with no plate reads as unclaimed to an anonymous visitor (fixed).**
`GET /api/lineage/:publicCode` only serves plates whose `plate_status` is `active` or `superseded` (`functions/api/lineage/[publicCode].js`, the `WHERE plate.plate_status IN ('active', 'superseded')` clause near line 67). An identity registered without a plate (`plate_status` stays `legacy`, which `/qr/`, `/api/registry/:code` and `/api/atlas` all serve) answers `404 not_found`. The anonymous relationship in `components/collector/wired.tsx` (the `relationship` memo, around lines 592 to 611) turns a lineage `not_found` into `unclaimed`, so the piece page shows "Unclaimed artwork" and a lit Begin for a piece a keeper already holds, which `components/collector/PiecePage.tsx` and its comment say should never happen ("a lit Begin on a piece someone already holds is the worst wrong frame"). Reproduced twice: through the API (check F1) and in the browser (screenshot 07). Signed-in visitors are not affected, they use `/api/keeper/piece`. Why it was not fixed: serving lineage for `legacy` or `generated` plates widens what is public (the chain's events), so it needs Adrian's decision, and the alternative (the page falling back to the registry record) cannot tell held from unheld because that record carries no claimed flag.

*Fix.* `GET /api/registry/:publicCode` now carries one boolean on the identity, `held`: true when the plate row has a keeper bound, a recorded claim and no release (`keeper_user_id` set, `claimed_at` set, `released_at` NULL, the same rule as the governed keeper record and the public Atlas feed; helper `isPlateHeld` in `utils/publicRegistry.ts`). It exposes no keeper id, name, date or place. The lineage endpoint still serves only `active` and `superseded` plates. In `components/collector/wired.tsx` the anonymous relationship now comes from `deriveAnonymousRelationship` (`components/collector/anonymousRelationship.ts`): lineage `not_found` with `held` true reads `registered`, the state an anonymous visitor already gets for a held, active plate (existing locked wording, nothing new); `not_found` with `held` false or missing stays `unclaimed`. Evidence: chain checks F1 (held legacy identity: lineage 404, `held` true, no keeper fields in the record, `held` false when released and true again when restored) and the browser walk check F1b (the anonymous page for ZZ-902 no longer says "Unclaimed artwork"); unit tests in `tests/public-registry-identity.test.ts` and `tests/anonymous-relationship.test.ts`.

**F2. A generated but not yet activated plate has no public lineage either (fixed).**
Same endpoint and clause as F1, for a plate between `prepare-plate` and `activate`. Between those two steps a bound piece reads as unclaimed to anonymous visitors. After activation (check 3) the lineage returns `issued, first_bound, activated` and the page reads registered. In production that window is the time between preparing the plate files and the admin's four physical confirmations, so it only matters for a piece handed over before activation.

*Fix.* Same `held` flag. Chain checks F2: with a generated plate and no keeper the record says `held` false (genuinely unclaimed, lineage 404); after a keeper binds, before activation, lineage is still 404 and the record says `held` true, so the page reads registered. After activation the lineage returns `issued, first_bound, activated` as before.

**Observation, not a defect.** A new identity cannot be bound until its identity recovery copy has been downloaded and verified (`identity_recovery_not_qualified`, 409). That matches runbook steps 4 to 6 and is the intended gate; it is listed because a rehearsal that skips the step sees every claim refused.

## Part A. Passing a piece from one keeper to another

Run in the same chain (checks `P0` to `P12`, `L`, `M`), through the real endpoints so the database triggers ran. The only direct database writes are the ones that have no endpoint: the birth profile rows the privacy endpoint requires, one `piece_lights` row for ZZ-902, and the expiry date of one throwaway passing (the 30 day clock is not injectable). Mail is off: `RESEND_API_KEY` is not in the throwaway `.dev.vars`, so every send takes the `email_not_configured` branch (`functions/api/_lib/caretakerPassing.js` `sendInvitation` and `sendSenderAcceptanceNotice`); checks P1 and P6 assert the recorded `delivery_error` and `sender_notice_error`. The invitation token is not returned by the API (it travels only in the email), so the script derives it with the same HMAC the server uses (`REGISTRY_STEP_UP_SECRET`, `invitationToken`).

### What exists for passing a piece

| Path | Where | State |
| --- | --- | --- |
| Caretaker passing (recipient verified): create, resend, cancel, accept | `functions/api/keeper/passing.js`, `_lib/caretakerPassing.js`, migration 046 | built, run |
| Expiry of a passing (30 days) | same | built, run (lazy: marked expired when read or accepted) |
| Wrong receiver, unverified receiver, sender accepting their own passing | same | built, run |
| Artist's governed steward transfer | `functions/api/admin/maintenance/[id]/actions.js` (`transfer_steward`) | built, run (ZZ-902) |
| Contested claim, steward refuses | `functions/api/keeper/claim-refusal.js` | built, run (ZZ-901) |
| Contested claim, thirty-day silence pass | `functions/api/_lib/claimSilence.js` | built, not run: it records a reminder only after an email really sent, so with mail off it cannot complete (verified: window stays open with zero reminders) |
| A keeper releasing a piece | none | not built: nothing sets `keeper_pieces.released_at` (only `_lib/keeperClaim.js:170` clears it) |
| Receiver declining a pending passing | `_lib/caretakerPassing.js` `declineCaretakerPassing`, action `decline` | built, run (P13, see the later section). Undoing an accepted passing is not built |

### Results

| Check | What was run | Result |
| --- | --- | --- |
| P0 | ZZ-903 issued, qualified, bound to S, plate activated; S writes a journal line and a private note, shares city and name; artist leaves a sealed message that S opens; the lighting site's real writer seeds the light and S hides it | pass |
| P1 | create (gift), replay, same key with a changed body (409), second pending (409), to oneself (409), wrong read-back, bad kind, value on a gift (400), non-keeper (403), anonymous (401), resend, sender view | pass |
| P2 | wrong receiver W inspect and accept (403 `recipient_mismatch`), sender accepting own passing (403), anonymous (401), unknown token (404), true receiver inspects; custody unchanged | pass |
| P3 | cancel by another account (404), by the sender (200), again (200 replayed), accept after cancel (409), custody unchanged | pass |
| P4 | receiver whose email is not verified cannot accept (403) | pass |
| P5 | expired passing: accept 410, reads as expired; a new passing is allowed afterwards | pass |
| P6 | R accepts (200), accepts again (replay), W (403), old keeper accept (403) and cancel (409); one transfer receipt; sender notice recorded as failed `email_not_configured` | pass |
| P7 | public lineage gains one `transferred` event with only `fromRef`, `toRef`, `transferKind`; no email, name, journal, note, artist message, Ownership Code or declared value on lineage, registry or Atlas; `held` stays true; S's consent no longer places or names the piece on `/api/atlas` | pass |
| P8 | old keeper S: `byYou` false, no light, note or history; cannot show or hide the light (403), read or write intentions (403), edit the note (403), read the sealed message (404), change the piece's privacy (404 `piece_not_held`) | pass |
| P9 | new keeper R: sees the piece as theirs, display location null, empty intention list, none of S's words, default privacy; can show the inherited-hidden light; placing the piece in their own city shows no name of S or R | pass |
| P10 | artist transfer of the plateless ZZ-902 to W: locked registry 403, stale version 409, unverified target 409, same keeper 409, bad kind 400, correct 200, replay 200 with no second transfer; light never hidden stays visible; `held` true | pass |
| P11 | open contested claim on ZZ-901 stays open with zero reminders (fail closed, mail off); claimant cannot refuse (403); keeper refuses (200); repeat 404 | pass |
| L1 to L5 | Lightweaver modules (see Cross-site below) | pass |
| M1, M2 | Mandala Codes Your pieces (see Cross-site below) | pass, one finding |
| P12 | keeper releasing a piece; declining or undoing an accepted passing | not built |
| P12 | silence pass completing; email delivery of invitation and sender notice | not run (mail off by design; the refusal branch of the first was run) |

### Cross-site (lighting site and Mandala Codes), reading `origin/main` of each clone

Lightweaver at `f81e9609`, Mandala Codes at `a18d5bd`. Substitutions, both named in the results: Lightweaver's `artworks.js` is replaced by a stub holding its real `REGISTRY_CODE` line (the real file imports the Studio's project model), and Mandala Codes' `_lib/auth.js` is replaced by a stub that trusts a header (the real one verifies a Better Auth session). Everything else is the other repository's code. Nothing in either repository was edited.

| Check | Result |
| --- | --- |
| L1 `registryLight` writer writes the plate's light; the art site serves that exact row (name and colours) on `/api/registry/:code`; a malformed code is refused | pass |
| L2 `registryKeepers`: before the passing S's person id gets the plate code, R's and a third person's do not; after the passing (real endpoint) it is the other way round | pass |
| L3 `registryPlates` lists the plate with the title "NON-PRODUCTION Passing Rehearsal Piece" and "Unique", before and after | pass |
| L4 `registryStaff`: a worker added through the staff endpoint is listed; a removed row and an unknown address are not | pass |
| L5 a light update from the lighting site while the keeper has it hidden keeps `hidden_at` and stays off the public record; after the passing the writer still leaves `hidden_at` alone | pass |
| M1 Your pieces: before, S sees ZZ-903 with their own journal line, note and hidden light, R sees nothing; after, S sees nothing and R sees the piece with no intention and no note, and neither list contains the other's private text | pass |
| M2 after the passing the new keeper's Your pieces list carries no `hiddenLight` (the passing shows the light again; superseded finding, see Passing rules) | pass |

### The answer on `piece_lights.hidden_at` across a passing

*Superseded 2026-12-15: a passing now clears the hide, see "Passing rules" below. The text that follows is what the first run found.*

It is unchanged. Before the passing S hid the light (`hidden_at` 1797339183742 in the last run); after the accepted passing the value is the same millisecond. The row is keyed by plate code, not by keeper, and nothing in the passing path (`_lib/caretakerPassing.js`, the admin transfer in `maintenance/[id]/actions.js`) touches `piece_lights`. So the new keeper inherits the old keeper's hide: the public record shows no light, the new keeper's `GET /api/keeper/piece` reports `light.hidden: true`, and Mandala Codes lists it as `hiddenLight` to the new keeper only. The new keeper can show it (`POST /api/keeper/light`, 200). The lighting site's own writer preserves `hidden_at` too (`registryLight.js` line 12, `ON CONFLICT ... DO UPDATE` leaves the column alone), before and after the passing. A light that was never hidden stays visible across an artist transfer (ZZ-902). Behaviour recorded, not changed: whether a passing should clear the hide is Adrian's decision.

## Part B. A practice sale through to the registry

Checks `SA1` to `SA9`, synthetic data only. Mail: invoice sharing (`functions/api/admin/invoices/[id]/send.js`) sends no email at all (it marks the invoice sent and returns a link path); invitation creation (`functions/api/admin/invitations.js`) returns the token to the admin and sends nothing; none of the functions in this path (invoices, mark-paid, sale review, invitations, redeem) calls a mail provider, and `RESEND_API_KEY` is not set in the local run (checked by the `email_not_configured` records in Part A). Stripe checkout was not touched.

### The path that is implemented

Artist creates an invoice in the studio tool (needs a payment preset) → shares it → records a manual payment (`mark-paid`, idempotent by key) → reviews the paid invoice into a verified sale (`/api/admin/collector-sales/invoices/:id`, ties the sale to one artwork record and, when it exists, the keeper identity) → the artist creates an invitation for that keeper piece by hand (`/api/admin/invitations`) → the buyer redeems it with a verified account (`/api/invitations/redeem`), which binds them as first keeper.

| Check | What was run | Result |
| --- | --- | --- |
| SA1 | two similarly named synthetic pieces issued and qualified: ZZ-905 edition 1 of 3 and ZZ-906 unique; the registry record of the first is ZZ-905 edition 1 | pass |
| SA2 | payment preset and a synthetic invoice created (201); sharing marks it sent and sends no email | pass |
| SA3 | an unpaid invoice cannot become a sale (409); a manual payment is recorded once, the retry with the same key is a replay (one event), a further payment is refused as overpayment | pass |
| SA4 | the review refuses an edition beyond the edition size and a wrong edition kind (400, nothing recorded); the true review records one sale linked to ZZ-905's keeper piece id | pass |
| SA5 | a retried review returns the same sale; the same invoice for another piece (ZZ-906) is refused (409 `invoice_sale_conflict`); one sale row and one item; sale record, artwork record and registry identity are the same piece | pass |
| SA6 | invitation created (201, token to the admin only); retry with the same key refused (409); the preview names ZZ-905, not ZZ-906 | pass |
| SA6 | link between the sale and the invitation | finding |
| SA7 | a different verified person is refused (403); the buyer redeems (200, after fix F3); redeeming again (409 `invitation_used`); a second open invitation for the same piece cannot give a second ownership (409 `piece_already_held`); one redemption | pass |
| SA8 | the buyer keeps ZZ-905 and not ZZ-906; public record held true and false respectively; registry keeper is the buyer's account, the same identity the sale points to; `/qr` resolves to ZZ-905 and the same instance | pass |
| SA9 | Stripe checkout and automatic payment events | not built (off on purpose) |
| SA9 | a public inquiry feeding a sale record (`/api/inquire` creates no invoice, sale, invitation or registry record) | not built |
| SA9 | a duplicate event from a payment provider | not run (no provider webhook exists); the manual payment retry was run |

## Part C. 27 unit tests failing locally

| Question | Answer |
| --- | --- |
| Cause | The three test files `tests/living-legacy.test.ts`, `tests/registry-maintenance.test.ts` and `tests/registry-recovery-qualification.test.ts` shell out to the `sqlite3` command line program (`living-legacy.test.ts:117` and `:124`, `registry-maintenance.test.ts:100` and `:108`, `registry-recovery-qualification.test.ts:45`). It is not installed in this container (`which sqlite3` finds nothing), so the first call throws `spawnSync sqlite3 ENOENT` (16 tests) and the assertions that read the missing `stderr` fail with `The "string" argument must be of type string` (10 tests, `assert.match` on `undefined`). 11 + 11 + 5 = 27 failing tests, no other test fails. |
| Not the cause | Node version (v22.23.5 here; the files run), missing local keys (the ownership code encryption test fails only on its migration-reading subtest), or test ordering (the same 27 fail when each file runs alone). |
| CI | `.github/workflows/test.yml` runs on `ubuntu-latest`; the workflow installs nothing for `sqlite3`, so the runner image has to provide it (not verified from here, but CI's test job is green). |
| Fix | Install the CLI: `sudo apt-get install sqlite3` (Linux) or nothing on macOS (preinstalled). Then `npm run test:unit`. Verified here with a stand-in `sqlite3` program on `PATH` (the container cannot install packages): `npm run test:unit` gives 1445 tests, 1445 pass, 0 fail. |
| Defect? | No code defect. The undeclared dependency on the `sqlite3` binary is a documentation gap only, recorded here. |

## Defects and findings from parts A and B

**F3. First keeper redemption of an invitation reported failure after it had succeeded (fixed).** `redeemArtworkInvitation` (`functions/api/_lib/artworkInvitations.js`, line 350) required the guarded `UPDATE keeper_pieces` inside the batch to report exactly one changed row. Under the local D1 (workerd) `meta.changes` also counts the rows the table's triggers write, so it reported 2 (`[1,2,2,1,1,1]`), the code threw `piece_already_held` after the batch had committed, and the buyer got a 409 while the redemption receipt and the keeper binding already existed (a retry then said `invitation_used`). Whether production D1 counts trigger writes the same way is not verified; the code is now right either way: only "changed nothing" (`< 1`) means the guard refused. Test: `tests/artwork-invitations.test.ts`, "binds the keeper when the database counts trigger writes in the update's change count" (red before, green after; the other 10 tests in that file still pass). Other `changes !== 1` checks exist (for example `_lib/registryMaintenance.js:978`, `_lib/artistMessage.js:87`); they did not misfire in this run and were not changed.

Recorded, not changed (each needs the artist's decision, or is behaviour to know):

1. **Hidden light is inherited by the next keeper** (`piece_lights.hidden_at`, see above). `functions/api/keeper/light.js`, `_lib/pieceLight.js`.
2. **The sealed artist message is stamped revealed once per piece.** After a passing the new keeper reads it with `firstReveal: false` although they never saw it (`_lib/artistMessage.js:129` `revealForKeeper`). Decision needed: does a passing re-seal it, since the locked wording meets the vault opening with "Something was left for you"?
3. **The previous keeper's journal stays in the database and is unreadable to everyone**, including its author: `keeper/intention.js` requires an active binding (`findActiveBinding`, line 54). Not erased, not handed over.
4. **A locked yearly motivation by the previous keeper blocks the new keeper's** for that year: the check in `keeper/intention.js` line 172 (`kind = 'motivation' AND confirmed_at IS NOT NULL`) is not filtered by author. Read from the code, not run (it needs the birthday window). A new keeper would see `already_locked_this_year` for words they cannot read.
5. **The old keeper's `collector_piece_privacy` row stays** with their user id; it is inert (the Atlas join requires the row's user to be the current keeper) and is replaced by the new keeper's first privacy write.
6. **(Addressed in the later section "A paid sale makes the buyer's invitation".) No automatic invitation follows a recorded sale, and the two are not tied.** The invitation is made by hand from the keeper piece id; the invitation's recipient is not compared with the sale's `buyer_email`; a second open invitation for the same piece is allowed (only redemption is exclusive).
7. **(Addressed in the later section, with a limit.) An admin can type any artwork id into the paid-invoice review**; the review checks the id against the catalog and edition rules, not against the invoice's line text. A second review of the same invoice for another piece is refused. (The wrong-piece first review was not run against the real invoice, so only the refusal after the true review is evidenced.)

## Not run, and why

- A silence pass completing, and any email delivery (mail is off by design). Parts A and B are driven through endpoints only; none of their screens were clicked through.
- Registration ceremony UI, plate wizard UI, collector claim screens and archive download driven by the browser: not run. The rail was driven for real, but each linked screen was exercised through the endpoint it calls rather than by clicking through it.
- Email delivery, Stripe, Cloudflare Access, the real R2 bucket and the real D1: not run by design (production boundary). The local R2 is workerd's in-memory/persisted emulation, so "backup verified" here proves the code path, not the production bucket.
- `workers.cloudflare.com` and `sparrow.cloudflare.com` are blocked in this sandbox; wrangler's telemetry and update checks fail harmlessly and nothing else needed them.
- The migration journal was exercised on an empty database only. Migrating a populated database (production) was not rehearsed.

## Passing rules, 2026-12-15 (second round)

Adrian decided four rules about what a passing does. Each is built server side, has unit tests (`tests/passing-rules.test.ts`, plus one test each added to `tests/elevated-ownership-claim.test.ts` and `tests/claim-silence.test.ts`) and rehearsal checks (`scripts/rehearsal-passing.mjs`, `scripts/rehearsal-cross-site.mjs`). No collector-facing wording changed.

| Rule | What changed | Rehearsal check |
| --- | --- | --- |
| Light shown again | After a passing commits, `piece_lights.hidden_at` for that plate becomes NULL (`showLightAfterPassing` in `_lib/pieceLight.js`, called by the caretaker accept, the elevated code claim, the silence pass and the artist's steward transfer, never on a replay and never on a first claim). Soft: a missing table or a failed write is logged and the passing still stands. The new keeper can hide it themselves. | P9 "hide cleared by the passing", P9 "R can hide ... and show it again", P10 (ZZ-902 hidden by C, shown after the artist transfer), M2 now a pass, L5 now expects NULL before the lighting site's write |
| First reveal for each new keeper | `revealForKeeperUser` in `_lib/artistMessage.js`: a new table `artist_message_reveals` (migration 055) holds one row per keeper and message. The message's own reveal stamp and the earlier keeper's row are kept; nothing is hidden or re-sealed. A reveal made before the table existed, inside the current keeper's custody, counts as theirs. | P9 "the artist's sealed message": R first true, second false, two reveal rows, stamp unchanged |
| Journal readable by its author | `GET /api/keeper/intention` answers a past keeper (someone who authored entries on the piece but no longer keeps it) with their own entries only, `readOnly: true`, `birthdayWindow: null`. Writes still need the active binding (403). The successor reads none of them. "Author permits the successor to read" is not built (no locked wording). | P8 "S can still read their OWN journal", P9 "S's journal line is preserved", P9 not built entry |
| Yearly intention per person | The check in compose is filtered by author, and the unique index `uniq_keeper_motivation_year` (008) is replaced by `uniq_keeper_motivation_year_author` (migration 055). Reproduced red first: the new keeper's compose answered 409 `already_locked_this_year`, and with the code fixed the old index still failed their confirm. | P0 (S locks theirs), P9 "per person" (R composes and locks the same year, two locked rows) |

Migration `055_per_keeper_passing_rules.sql` is applied to production by hand (`npx wrangler d1 execute adrian-website --remote --file migrations/055_per_keeper_passing_rules.sql`). Until it is applied the code behaves as before: the first reveal stays once per piece, and a previous keeper's locked yearly intention still blocks the new keeper's confirm for that year.

Not run in the rehearsal: the silence pass and the elevated code claim (covered by their unit tests; the silence pass needs sent reminder emails). The artist's steward transfer and the caretaker accept ran through their real endpoints.

## Re-running

`npm run rehearsal` (add `REHEARSAL_KEEP=1` to keep the worktree for the browser walk; the cross-site checks need the two other repositories at `/home/claude/LED-Programming` and `/home/claude/mandalacodes`, overridable with `REHEARSAL_LIGHTWEAVER_REPO` and `REHEARSAL_MANDALA_REPO`), then `npm run rehearsal:browser`. The worktree is created from the committed `HEAD`, so commit a code change before re-running to have the rehearsal run it. Both exit non-zero on any `fail`; findings do not fail the run. Ports are 8791 and 8792, overridable with `REHEARSAL_PORT` and `REHEARSAL_BROWSER_PORT`. The run directory defaults to `/home/claude/rehearsal-run` (`REHEARSAL_DIR`) and is wiped at the start of each chain run.


## A paid sale makes the buyer's invitation, and the receiver can decline (later the same day)

Checks `SA6`, `SA7`, `SA10` (changed and new) and `P13` (new). Same method as above: real endpoints through `wrangler pages dev`, synthetic data, mail off. The script uses one fixed run directory and port by default, so two sessions running it at once on one machine break each other (a run overlapped with another session's failed, and a run with a separate `REHEARSAL_DIR` and `REHEARSAL_PORT` also failed at sign-up); the counts above are from a run with the machine otherwise idle.

**Chain run: 164 pass, 0 fail, 6 findings, 6 not built, 3 not run** (it was 157 pass, 0 fail). The 6 not built are the earlier 4, plus two lines this change added on purpose: the manual delivery of the invitation to the buyer, and a keeper giving a piece up with no receiver.

### Sale to invitation (owner decision A)

| Check | What was run | Result |
| --- | --- | --- |
| SA6 | the paid-invoice review (SA4) made the invitation in the same step: created, addressed to the invoice's buyer email, linked to the sale by its idempotency key `sale-invitation:<saleId>`, token returned to the admin only, one row | pass |
| SA6 | a retried review returns the same sale and the same invitation (`created` false, `invitation_exists`, same id, no token again, still one row) | pass |
| SA6 | a second open invitation for the sold piece by hand is refused (409 `open_invitation_exists`); a hand-made invitation for a piece with none (the decoy) still works (201); a second for the decoy is refused (409); the sale-made key cannot be typed by hand (400) | pass |
| SA7 | a different verified person is refused (403 `invitation_recipient_mismatch`); the buyer redeems the sale-made invitation (200); again 409 `invitation_used`; one redemption | pass |
| SA10 | an invoice accepted from a quote that names ZZ-906, reviewed as a sale of ZZ-905: 409 `invoice_artwork_mismatch`, no second sale | pass |
| SA10 | an invoice made by hand names no artwork in machine-readable form: the review reports `invoiceArtworkReference` `none` | pass |

How the link works without a schema change: the invitation's existing unique `idempotency_key` carries `sale-invitation:` and the sale id. The sale finds its invitation by that key; the invitation finds its sale by cutting the key. `createArtworkInvitation` refuses that prefix unless a sale supplies it, so the link cannot be typed by hand. Redemption of a sale-tied invitation also requires the verified email to equal the sale's `buyer_email` (case-insensitive); that is in addition to the existing recipient check, which already applied to hand-made invitations too. A sale-tied invitation whose sale cannot be read fails closed.

If the piece is already held, already has an open invitation, is not registered, or the invoice has no buyer email, the review still records the sale and answers with `invitation: { created: false, reason }` (`piece_already_held`, `open_invitation_exists`, `no_registered_piece`, `no_buyer_email`, `invitation_not_created`). The invitation step cannot fail the sale: it runs after the sale commits and catches everything. The invitation lasts 30 days (`SALE_INVITATION_DAYS`), a number the owner can change.

Remaining manual step: nothing emails the buyer. The admin reads `result.invitation.token` from the review response once and hands the link over. The token is stored only as a hash, so it cannot be shown again; if it is lost, revoke the invitation in the admin list and make a new one by hand. Automatic sending was held back on purpose (money and account email do not cross between the owner's sites; the delivery wording is not settled).

Typed artwork against the invoice (finding 7): invoice line items are free text (`description`, `terms`, `amountCents`) and carry no artwork field, so nothing was invented. The one machine-readable reference is `source_quote_json.artworkId` on an invoice accepted from a saved estimate. The review compares the typed id with it when it is a piece id (`AB-123` shape) and refuses a difference (409). A hand-made invoice has no reference, so for those the typed id is still only checked against the catalog and edition rules, as before.

### The receiver declining (owner decision B)

| Check | What was run | Result |
| --- | --- | --- |
| P13 | decline by W (403), the sender (403), an unverified account (403), anonymous (401), unknown token (404): the passing stays pending | pass |
| P13 | R declines (200 `declined`); the same decline again is a replay (200); accept afterwards 409 `passing_not_pending`; the sender cannot cancel it (409); the sender and the receiver both read `declined` | pass |
| P13 | custody unchanged: S still keeps ZZ-903, no transfer intent, no receipt, no new lineage event; the next passing (P5, kind sale) is allowed afterwards | pass |

No schema change. The `status` column's CHECK allows only pending, accepted, cancelled and expired, and its row CHECK ties each status to its date columns, so a `declined` value would need the table rebuilt. A decline is stored as `cancelled` with `cancelled_at` set and the marker `declined_by_recipient` in `delivery_error` (only written while a passing is pending, so it cannot be overwritten). The API reads it back as status `declined`. A later migration could give it a status of its own; nothing needs it now.

Not built, on purpose: a keeper giving a piece up with no receiver. The settled rule is that a piece is never orphaned, so there is no action that ends a hold without a named receiver or the thirty-day silence pass.

The screen: the locked wording has "This is not my piece" only on the invitation of door two (artwork invitation), not on the receiver's screen for a caretaker passing, so no button was wired. Words needed from the owner are listed in the pull request.
