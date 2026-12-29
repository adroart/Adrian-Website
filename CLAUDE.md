---
name: adrian-website
status: active
stack: [Vite, React 18, TypeScript, Tailwind v4, React Router v7, Cloudflare Pages Functions, D1, R2, Better Auth, Stripe]
deploy: https://adrianrasmussen.com
family: art
last_reviewed: 2026-08-28
---

# Adrian Rasmussen Art Website — personal portfolio + shop

## Rulings come first

Start at the front door, [canon/README.md](canon/README.md). Read [what Adrian has decided](canon/rulings.md) (`canon/rulings.md`) before planning or building anything. To see what version 2 is, space by space with pictures and status, open [the blueprint](canon/blueprint.md); keep its card current when your work changes a space's status (edit `canon/blueprint/cards.py`, run `python3 canon/blueprint/build.py`). To find a plan, open the map (`todo/plans/README.md`). A new plan gets a row there in the same commit.

## Handoffs (standing rule, global)

**Never give Adrian a zip file for a handoff.** A handoff is plain files saved on GitHub, given to him as links he can open. No archive as the handoff, and none as a "second copy" either. (Adrian, 2026-11-16.)

## What this is
Personal art website for Adrian Rasmussen, a multidisciplinary artist. It showcases creations, writings, a shop, commission inquiries, customer accounts, and the canonical artwork registry. Catalog content is compiled from local data. Cloudflare Pages Functions, D1, and R2 provide the backend.

## Stack & constraints
- Vite + React 18 + TypeScript + Tailwind CSS 4.2 + React Router v7
- Cloudflare Pages Functions with shared D1 accounts and registry data, plus R2 backups
- Better Auth for customer and administrator sessions
- Cloudflare Pages (merging to `main` triggers deploy)
- Stripe Checkout Sessions (payment links currently placeholders)

## Entry points
- `index.tsx` — app bootstrap (repo root)
- `App.tsx` (repo root) — route definitions (static routes BEFORE `:id` catch-alls — order matters)
- `data/mockData.ts`: primary compiled artwork, writing, and product catalog
- `types.ts` (repo root) — TypeScript type definitions

## Where to look for…
- **Start here: the front door** → `canon/README.md`. One page for the why, the rulings, the system and the seven layers (higher wins). `canon/` is the one home of Adrian's why (`canon/why/`), his rulings and the system pages (`canon/system/`); Mandala Codes and the other repos point here and keep no copy.
- **Adrian's rulings (READ BEFORE ANY DESIGN, WORDING, GLOBE OR DATA CHANGE)** → `canon/rulings.md`. A row there beats any default, placeholder or recommendation. When you record a new decision of Adrian's anywhere, add or edit its row in the same change, and mark the old text it replaces as superseded at its line.
- **Website rebuild** → [Living build plan](todo/plans/art-experience.md). Start at Current work, check the decision log and update the relevant test evidence in the same change. The collector master below still governs its flow.
- **Claude and Astra (Codex) working together** → `todo/plans/rebuild/agents.md`. Claude builds version 2; Astra is optional and used rarely.
- **Collector journey — the settled flow (READ BEFORE BUILDING ANY OF IT)** → `todo/plans/collector-screen-wording.md` is the master record: every screen's locked wording in Adrian's voice, the privacy model, the passing mechanic, the rules. Its two companions render the flow visually: `todo/plans/collector-flow-preview.html` (every screen as a phone card) and `todo/plans/collector-flow-chart.html` (the whole journey with branches). Open all three before touching registration, the piece page, unlock, transfer, or onboarding. The wording is locked; do not paraphrase it.
- **The journeys step by step, with real screens** → `scripts/playbook/README.md`. When you change a screen on a journey it walks, walk it again in the same change.
- **The Resonant Grid, caretakers, the globe and its lights (READ BEFORE ANY GLOBE, ATLAS, CARETAKER OR DOT WORK)** → `canon/system/grid.md`. It digests every file where Adrian designed the system and opens with his rulings, which override any default in code or plans. The one most often broken: **the dot's size is the piece (its physical size and its cost); the dot's glow is how much its caretaker interacts with and feeds it.** Nobody is behind: continuous, soft-capped, never a count or a tier. The companion site's globe lives in the `adroart/mandalacodes` repo and follows the same rules.
- **What relies on what (check before changing a part, a ruling or an engraved address)** → `canon/system/parts.md`, and `node tools/connections/check.mjs --on art:part:piece`. How names work across all of Adrian's projects: `tools/connections/README.md`. A new numbered list in a plan never uses a ruling's letters (A, D, G, H, P, R, S, W).
- **QR registry and rules** → `data/qrRegistry.ts` (single source of truth for every issued QR code)
- **Works page (permanent artwork record)** → `components/WorksPage.tsx` at `/works/:id`
- **QR index (private registry)** → `components/QRIndex.tsx` at `/qr`
- **QR redirect function** → `functions/qr/[number].js` (Cloudflare Function, permanent infrastructure)
- **Short links (codes engraved in wood)** → `functions/Q/[code].js`, table `short_links` (migration 066), managed on `/qr`; a code is drawn for the laser with `scripts/v2/gateway/draw_gateway.py` (the dandelion, D18). Permanent once engraved: read `canon/system/permanence.md` before moving anything they lead to.
- **The ledger as a plain text file on GitHub** → `functions/api/_lib/plainLedger.js` (writes it, from `functions/api/_middleware.js`), `utils/openLedger.ts` (what goes in), `todo/plans/plain-ledger.md`. Off until its two settings exist. Never let a name, a secret code or a price into it.
- **Copies out of Cloudflare when something changed, and bringing the site back without it** → `canon/system/permanence.md` (what and why), `docs/safe-copies-setup.md` (switching it on), `utils/wholeCopy.ts`, `scripts/copies/`. A new table is copied by itself; a new R2 bucket must be added to `COPIED_BUCKETS`.
- **Artwork / product data** → `data/mockData.ts`. Works Adrian adds himself in Studio (`/admin/new-work`) are not in that file: `utils/addedWorks.ts`, `functions/api/_lib/addedWorks.js`. On the server look a work up with `workById`, never a map made once when the module loads.
- **The story of one piece** → what Adrian gives a work in Studio (`/admin/piece-story`): his words, his voice, a film, one of his writings. `utils/pieceStories.ts`, `functions/api/_lib/pieceStories.js`, shown by `components/v2/piece/WordsLayer.tsx`. Never written for him. The story in a registered piece's permanent record is a separate text with its own screen.
- **Text of the writings** → `content/stories/*.md`, copied from Adrian's private book (`adroart/artistdreams`, `writings/`). Do not edit the words here, by hand or in the `/keystatic` editor: change them in the book, which sends only text Adrian has approved (canon W19).
- **Adrian's voice (read before drafting any wording in his name)** → `voice/GUIDE.md` in his private book (`adroart/artistdreams`). It is the one guide to how he speaks and writes, and it grows each time he rewrites a draft. Point to it, never copy it here: it holds his private spoken words and this repository is public. If you cannot open the book, say so and do not guess his voice. A draft written from it is still unapproved wording until he approves the exact words.
- **Images (`/media/image/*`)** → `docs/MEDIA-DELIVERY.md`. Originals are in R2 (`adrian-website-media`), served and resized by the media Worker `workers/media.js` (`wrangler.media.toml`, zone route `adrianrasmussen.com/media/*`, deployed by hand, not by merging). URLs come from `utils/media.ts`. Not Cloudinary: `todo/plans/archive/IMAGE-WORKFLOW-PLAN.md` is a superseded plan.
- **Accounts and registry data** → `functions/api/`, `migrations/`, and the shared D1 database
- **Before writing a database query** → D1 allows far less in one query than the SQLite the unit tests run on, so a query can pass here and never work on the site. `tests/d1-limits.test.ts` guards the known limits; give a list of ids as one JSON value with `json_each`; `npm run rehearsal` runs the real D1.
- **Registry source-chain import** → `utils/atlasSourceImport.ts` and `scripts/import-atlas-source.ts`
- **Public Atlas projection** → `functions/api/atlas.js` at `/api/atlas`
- **Creations / category pages** → `components/Creations.tsx`, `components/MultidimensionalArt.tsx`, `components/SubcategoryPage.tsx`
- **Shop** → `components/Store.tsx`
- **Oracle hub page (directory only)** → `components/OracleGateway.tsx` at `/oracle`
- **SEO utilities for Universal Language art series** → `utils/universalLanguage.ts`

## "Universal Language" — art series only on this site
The art series at `/creations/multidimensional-art/universal-language` is the
only Universal Language presence on this site. The companion *oracle deck* of
the same 64 pieces lives at **mandalacodes.com** as its own project. The
`/oracle` page on this site is a small directory that points there.

Old oracle URLs (`/oracle/universal-language/:n`, `/universal-language/:n`,
`/creations/oracle-cards/*`) redirect to the matching page on mandalacodes via
inline external-redirect components in `App.tsx`.

SEO copy on art-series pages cross-links to mandalacodes so the deeper project
remains discoverable; oracle framing belongs on mandalacodes, not here.

## Design system
- Color palette: `paper / wood / stone / bronze` (defined in `src/index.css`)
- Fonts, three roles, and nothing else: `--font-display` Cormorant Garamond (titles,
  headings, the brand name), `--font-body` Lora (running text), `--font-label` Karla
  (uppercase eyebrows, meta, data). `--font-tabular` for real monospace.
  Do NOT use `--font-sans` or `--font-mono`: they are Tailwind's built-in slot names,
  kept only so existing `font-sans` / `font-mono` classes keep rendering, and they are
  misleading — `--font-sans` resolves to Lora, a serif, and `--font-mono` to Karla, a
  sans. (This entry used to say "Lato"; Lato has not been loaded for some time, and six
  components referenced it and were silently falling back to Helvetica.)
- Version 2 headings are the exception: Jost 300 capitals, 0.2em tracking (`.v2-title`,
  `.v2-heading` in `src/master.css`), Adrian's pick of 16 December 2026 (canon/rulings.md D1).
  Inside version 2 there are only two faces (canon/rulings.md D20, 23 December 2026): Jost for titles,
  headings, labels, buttons and figures, Lora upright for everything read; no italic, no Karla, no Cormorant,
  no monospace. The type pass block at the end of `src/master.css` enforces it.
- Text colour starts at the 600 step. The 300/400/500 steps of the wood and bronze
  scales fail WCAG AA on the light grounds (measured 1.52:1 to 3.91:1) and are border
  and background colours only. Inside a `.dark-preserve` band the scale is NOT
  inverted, so text there needs a LIGHT step instead — never blanket find-and-replace
  a text colour class across the codebase. `npm run test:e2e` covers this.
- No icons, no badges, no stickers — text and color only for states
- No em dashes — use commas, periods, or "to" for ranges
- Middle dot separator (·) for inline piece details

## SEO rules (enforced — do not override)
- Never use "wall art" anywhere on the site
- Never use "oracle" in SEO for art-series pages (`/creations/multidimensional-art/*`). The oracle framing belongs on mandalacodes.com, not here.
- UL meta descriptions should mention that the companion oracle deck lives at mandalacodes.com (one creator, two SEO surfaces)
- UL alt text: `[Piece Name], Universal Language [Number]. Original multi-dimensional wooden sculpture by Adrian Rasmussen.`
- UL image filename: `universal-language-[number]-[piece-name-slug]`
- UL pieces are multi-dimensional wooden sculptures — use that term in marketing

## Deploy
Push to `main` → Cloudflare Pages auto-deploys. Remaining work lives in `TODO.md` at the project root.

## TODO format
`TODO.md` follows the workspace TODO convention: one plain sentence with `_(band: …)_ _(effort: …)_`; big items link a plan in `todo/plans/<slug>.md`. The old **Bold lead.** format is retired.

## Code Review Rules

For Codex or any reviewing agent on this repo:

- Flag any em dash or en dash in user-facing copy, "wall art" anywhere, and "oracle" in SEO for `/creations/multidimensional-art/*`.
- Flag text colour classes below the 600 step on light grounds, and icons, badges or stickers used to show state.
- Flag any change to wording from `todo/plans/collector-screen-wording.md`, to `functions/qr/[number].js`, or to old URL redirects in `public/_redirects` and `App.tsx`.
- Flag anything that writes to the production database from a preview or test, and any private data (tokens, prices paid, keeper identities, addresses) reaching a public page or log.
- Flag availability shown as "available" without a confirmed physical original once B1a exists, and flag `LAUNCH_FLAGS` changes.
- Flag any change that contradicts a row in `canon/rulings.md`.
- Do not flag style preferences that the design system above does not state.
