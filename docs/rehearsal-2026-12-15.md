# Collector registry rehearsal, 2026-12-15

An end-to-end run of the collector registry on an isolated local backend, with the real Pages Functions of this repo (base commit `6c759ca`, `origin/main` at the time). Everything is synthetic and local. Nothing touched production: no `--remote` command, no real email, no payment, no deploy, no committed flag change.

## What was run

| Piece | What it is |
| --- | --- |
| `scripts/rehearsal-chain.mjs` | Builds a throwaway git worktree, flips `livingLegacy` to true there only, applies every migration to a fresh local D1, starts `wrangler pages dev` (workerd, local D1 and R2) and drives the real HTTP functions with `fetch`. |
| `scripts/rehearsal-browser.mjs` | Builds the frontend in that same worktree, serves it on the same local state and walks `/admin/rehearsal` with Chromium (Playwright). |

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

Chain run: 88 pass, 0 fail, 0 findings (F1 and F2 fixed, see below). Browser walk: 14 pass, 0 fail, 0 findings. A first draft of the script failed 20 and later 1 to 2 checks; every one of those was my expectation being wrong (artwork id shape, the recovery qualification step, an admin-only response that returns the code by design, the replay reveal), not a code defect, and each was corrected against the real behaviour. They are not counted as defects below.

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

## Not run, and why

- Registration ceremony UI, plate wizard UI, collector claim screens and archive download driven by the browser: not run. The rail was driven for real, but each linked screen was exercised through the endpoint it calls rather than by clicking through it.
- Email delivery, Stripe, Cloudflare Access, the real R2 bucket and the real D1: not run by design (production boundary). The local R2 is workerd's in-memory/persisted emulation, so "backup verified" here proves the code path, not the production bucket.
- `workers.cloudflare.com` and `sparrow.cloudflare.com` are blocked in this sandbox; wrangler's telemetry and update checks fail harmlessly and nothing else needed them.
- The migration journal was exercised on an empty database only. Migrating a populated database (production) was not rehearsed.

## Re-running

`npm run rehearsal` (add `REHEARSAL_KEEP=1` to keep the worktree for the browser walk), then `npm run rehearsal:browser`. Both exit non-zero on any `fail`; findings do not fail the run. Ports are 8791 and 8792, overridable with `REHEARSAL_PORT` and `REHEARSAL_BROWSER_PORT`. The run directory defaults to `/home/claude/rehearsal-run` (`REHEARSAL_DIR`) and is wiped at the start of each chain run.
