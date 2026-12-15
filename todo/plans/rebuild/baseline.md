# B0 baseline · what the code does today

[Build plan](../art-experience.md) · [Build](build.md) · [Evidence](evidence.md) · Audited 15 December 2026

This records what was checked in code, what was run, and what could not be verified from a container. It is a baseline, not live inventory. Re-check anything here before building on it.

## Revisions audited

| Repo | Branch | Commit | Note |
|---|---|---|---|
| adroart/Adrian-Website | docs/art-experience-plan | `e467f5c` | Code identical to `main` at `fc1688f` (the plan commit only adds docs) |
| adroart/mandalacodes | main | `ad6882c` | Read only. Shallow clone |

## Baseline checks (Node 22, Linux container)

| Check | Result | Note |
|---|---|---|
| `npm run typecheck` | Pass after a build | On a fresh clone it fails with 4 errors because `data/generatedStories.ts` is gitignored and only created by the build or `npm run generate:stories`. Run one of those first |
| `npm run test:unit` | 1,408 of 1,408 pass | Needs the `sqlite3` command line tool. Without it, 27 registry migration subtests fail with `spawnSync sqlite3 ENOENT`. The repo does not say so |
| `npm run build` | Pass | Prerender writes a head for the home page, static pages, categories, subcategories, every piece and every writing. Sitemap has 196 URLs |
| `npm run test:mobile` | 176 pass, 15 fail, 11 skipped | See [mobile result](#mobile-e2e). Not a clean baseline from a container |

Not verified from here: the deployed site, Cloudflare Pages settings (preview builds, environment variables, Access), production D1 contents, Resend and Kit. These need Adrian's dashboard or a browser on the live site.

## Trace: one work from catalogue to inquiry (UL-102)

1. **Catalogue.** `data/mockData.ts:221` defines `UL-102`, "Doorways Of The Unknown - 48". Work level `availability: 'READY_TO_SHIP'`, `price: 295`, `dimensions: '35.5 in (90 cm) square'`. Variants: 29 cm 295 made to order, 58 cm 1,111 made to order, 90 cm 3,000 in stock. The work-level price is the 29 cm price while the dimensions are the 90 cm size.
2. **Availability today.** `types.ts:1` has three states only: `READY_TO_SHIP`, `MADE_TO_ORDER`, `SOLD`. There is no physical original, no reserved, no custody and no dispatch region anywhere in the catalogue or migrations. 100 of 173 records are `READY_TO_SHIP` at work level. "Available now" in Creations (`components/Creations.tsx:188`) reads that work-level flag. A sale needs a code change and a deploy.
3. **Piece page.** `/creations/:id` accepts the title slug or the id and redirects id URLs to the slug (`components/PiecePage.tsx:124`). With variants the price shows as "From" the cheapest (`PiecePage.tsx:744`).
4. **Inquiry.** The piece page links to `/inquire` and passes piece, id, size, price, add-ons and availability in **router state** (`components/Inquire.tsx:135`). That context is not in the URL, so it is lost on refresh, cannot be shared and cannot arrive from another domain. `/api/inquire` sends one email through Resend and stores nothing (`functions/api/inquire.js:190`). It checks the piece against the static catalogue, not against stock.
5. **Atlas.** `/api/atlas` projects every catalogue artwork plus registered identities (`functions/api/_lib/collectorField.js`). A catalogue design with no registered piece appears as one "unregistered" identity. Only `share_city = 1` pieces carry a city (`functions/api/atlas.js:204`).

## Identifiers that survive across both domains

| Identifier | Example | adrianrasmussen.com | mandalacodes.com | Safe in a public URL |
|---|---|---|---|---|
| Catalogue id | `UL-102` | `/creations/UL-102` redirects to the slug. `artworkId` in `/api/atlas` | `pieceId`, and `?piece=UL-102` on `/atlas` | Yes. **The one shared key** |
| Edition | `UL-102:2` | Registry rows, `editionLabel` in `/api/atlas` | `?piece=UL-102:2`, kinship key `pieceId:edition` | Yes |
| Title slug | `doorways-of-the-unknown-48` | Canonical piece URL | Not used | Yes, this domain only |
| UL code | `48` | `/qr/48` and old `/oracle/...` URLs go to mandalacodes. Inquire accepts a card number from router state | Card pages, `?code=48` opens the ledger | Yes |
| Public code | `AR-XXXXXXXX` | `/qr/AR-...` and `/works/:id` | Shown in the projected Atlas state | Yes, look only |
| Size variant | `90 cm` | Piece page and inquiry state only | Not present | Not yet. No URL parameter exists |
| Physical original | (none) | Does not exist | Does not exist | Needs B1 |
| Viewing and invoice tokens | | `/viewing/:token`, `/invoice/:token` | | **Never** pass across domains |

The bridge for B4 therefore has one solid key (catalogue id plus optional edition) and needs two new ones: a variant parameter and a physical original id.

### Atlas URL parameters on mandalacodes today

`/atlas?piece=<id[:edition]>` selects a piece and drives Back. `series=`, `status=placed|seeking`, `view=wood` (the carved map), `view=ledger` and `code=N` (the written record) are all read from the URL (`components/AtlasPage.tsx:102` to `:120`, `:443`, `:855`). Kinship links only Universal Language pieces that share a trigram, never two editions of the same piece (`utils/kinship.ts:91`). `seeking` means registered but not placed, which must never be read as "available".

## Route matrix (production.md section 13)

Owner is the repo that serves the route. Index means what the page tells search engines today. Share preview means a prerendered head exists in raw HTML.

| Surface | Route today | Owner | Index today | Share preview | Pilot target | Rollback |
|---|---|---|---|---|---|---|
| Home | `/` | this repo | index | yes | Opening in experience.md, on v2 only | v2 is separate, live `/` untouched |
| Social shortcut | `/welcome` | this repo | index | no prerender | Keep, then lead with the shared work | unchanged |
| Creations, archive, available | `/creations`, `?view=archive&available=1`, `?category=` | this repo | index | `/creations` only, query views share the base head | Grid view, Available from verified originals | keep old query params working |
| Illuminated works | `/creations/illuminated-works` | this repo | index | yes | Light destination | page is empty today: no record sets `illuminated` |
| Series | `/creations/multidimensional-art/:subcategory` | this repo | index | yes | keep | unchanged |
| Piece | `/creations/:slug` (id redirects) | this repo | index | yes, product JSON-LD | Trustworthy work page (B1) | keep URL |
| Permanent record | `/works/:id` | this repo | **index** | no | keep distinct from piece page | unchanged |
| QR | `/qr/<n>`: 1 to 64 to mandalacodes card, `oracle` to the deck, `AR-...` and others to `/works/` | Pages Function | n/a | n/a | never change | permanent infrastructure |
| QR index | `/qr` | this repo | **index** | no | private tool | unchanged |
| Writings | `/writings`, `/writings/:slug` | this repo | index | yes | Stories | keep slugs |
| Poetry | `/poetry`, `/poetry/:slug` | this repo | index | list only, tracks not prerendered | Stories, one audio controller | keep slugs |
| About | `/about` | this repo | index | yes | Adrian and studio | unchanged |
| Inquire | `/inquire` (shop redirects here) | this repo | index | yes | inquiry with selection in URL (B5) | keep router state path working |
| Oracle directory | `/oracle` | this repo | index | yes | keep, points to mandalacodes | unchanged |
| Old oracle URLs | `/oracle/universal-language/*`, `/universal-language/*`, `/creations/oracle-cards/*` | `_redirects` 301 to mandalacodes | n/a | n/a | never change | permanent |
| Atlas | `/atlas` (local pointer page), `/atlas/*` (client redirect to mandalacodes) | this repo, globe on mandalacodes | index | no | Wall, Globe, Grid (B4) | keep `/atlas` pointer |
| Private viewing | `/viewing/:token` | this repo | **index** | no | Adrian's reply (B5) | unchanged |
| Invoice | `/invoice/:token` | this repo | **index** | no | unchanged | unchanged |
| Account | `/account/*` | this repo | **index** | no | unchanged | unchanged |
| Studio | `/admin/*` | this repo | robots.txt disallow | no | unchanged | unchanged |
| Collector shell | `/collector` | dev builds only | n/a | n/a | gated by `livingLegacy` | unchanged |

## Findings to act on

1. **Private token pages ask to be indexed.** `useSeoMeta.ts:167` writes `index, follow` on every route that has no config, which includes `/viewing/:token`, `/invoice/:token`, `/account/*`, `/qr` and `/works/:id`. robots.txt only blocks `/admin` and `/api`. Proposed fix, separate small PR: `noindex, nofollow` for viewing, invoice, account and qr, plus an `X-Robots-Tag` header in `public/_headers` for the token paths.
2. **The Atlas page's studio count reads designs as objects.** `components/AtlasPage.tsx` counts every catalogue artwork without a registered piece as "a piece resting at the studio in Bali". Made-to-order designs are not physical objects at the studio. Revisit the sentence in B4 once physical originals exist.
3. **There is no physical original anywhere.** Design and variant exist; the object does not. B1 cannot meet T01 without a runtime inventory record. See the review in [decisions](decisions.md#independent-review-15-december-2026).
4. **Inquiry context is in router state.** It cannot survive refresh, sharing or a cross-domain arrival. B5 should move the selection to URL parameters using the shared keys above.
5. **Price shown is the smallest size.** "From" plus product JSON-LD in USD comes from the cheapest variant, which the plan says never to headline. Needs Adrian's pricing decision (Q06 in decisions).
6. **Fresh clone setup is undocumented.** Generate stories before typecheck and install `sqlite3` before unit tests.

## Fixtures

Synthetic fixtures live in [`tests/fixtures/artExperience.ts`](../../../tests/fixtures/artExperience.ts) and are guarded by [`tests/art-experience-fixtures.test.ts`](../../../tests/art-experience-fixtures.test.ts). They model the design, variant and physical original layer that the catalogue lacks.

| Fixture | Ids | What it covers |
|---|---|---|
| B (UL 48) | `FIXTURE-UL48`, `FIXTURE-UL48-placed`, `FIXTURE-UL48-ready` | Three sizes, 29 and 58 cm made to order, two separate 90 cm originals. Only `-ready` is available. `-placed` is collected with a synthetic city |
| A (signature) | `FIXTURE-SIG-A`, `FIXTURE-SIG-A-1` | Behaviour only. Adrian has not chosen the work, so no media |
| C (photo only) | `FIXTURE-PHOTO-C` | One still, no film, no model |
| Fallbacks | `FIXTURE-UL48-reserved`, `-uncertain`, `-sold-unregistered` | Reserved, uncertain, and sold before registration (collected with no public city) |

The guard test fails if a fixture id could collide with the catalogue, if app code imports the fixtures, if a non-collected original gets a city, or if UL-102 loses the three sizes the fixture is shaped on. No production writes were made.

**Missing for real content:** the signature work and its media (A), a photo-only pick (C), a lighting clip with rights (D), a studio talk (E), a credited commission (F), and a physical stock count for every record marked ready to ship.

## Mobile e2e

Run on 2026-12-15 with the repo's Playwright config, Mobile Chrome project at 390 px, three workers, Chromium pointed at the container's browser: **176 passed, 15 failed, 11 skipped**.

- 2 failures in `purchase-inquiry.spec.ts` passed when re-run alone with one worker. They are timing-sensitive under load, not broken.
- `e2e.spec.ts:303` (piece image loads) and `account-profile-handoff.spec.ts:12` fail in the container because the media host and mandalacodes.com are blocked by its network policy. Expected to pass on a normal network; not proven here.
- 11 failures in `steward-registration.spec.ts` (registration, still gated off by `livingLegacy`). One re-run alone still failed waiting for a registration screen element. Not investigated further, since the pilot does not touch registration. Re-run on a normal machine or CI before calling this a regression.

Next agent: run `npm run test:mobile` once on CI or Adrian's machine to get a clean number, and record it here.
