# Pilot evidence

[Build plan](../art-experience.md) · Populate alongside the work. No live content or launch approval is implied.

## Fixture and asset ledger

| ID | Scope | Required | Readiness |
|---|---|---|---|
| A | One signature original | Real front, edge and in-room scale, same-work video and actual layer order, verified overlays | Behaviour fixture `FIXTURE-SIG-A` built. Work selection and permissions pending |
| B | Universal Language 48, UL-102 | Test three sizes, two distinct physical IDs, a synthetic public city and a separate available example | Synthetic fixture built: `tests/fixtures/artExperience.ts` (B0). UL-102 still has 29, 58 and 90 cm |
| C | Photo-only work | Single real still and factual caption, optional series link | Behaviour fixture `FIXTURE-PHOTO-C` built. Real selection pending |
| D | Lighting | One native phone clip with the work and effect identified, projection documented separately | Footage reported. Selection and rights pending |
| E | Studio voice | One casual talk, one related essay, transcript, crop and series scope | Article candidates in production section 5. Media review pending |
| F | Commissions | One credited personal project, one verified spatial example and consented words | Credits and permissions pending |

Use A and B as the two primary test paths. C through F can reuse cleared assets when their identity matches. Never assign code kinship to a Signature Piece by analogy. UL48-placed is a synthetic collected example with a removable public city. UL48-ready is a different synthetic 90 cm original without a placement. Only UL48-ready is available. Mock 29 and 58 cm as made to order. Keep real files and permissions in controlled storage. Record only an approved public ID or a readiness state here.

## Acceptance record

| ID | Exercise | Expected evidence | Result |
|---|---|---|---|
| T00 | Start from AGENTS.md on a clean checkout | Plan discoverable, route owners and baseline revisions recorded, fixtures isolated | **Pass with notes**, 2026-12-15. See [baseline](baseline.md) and the log below |
| T01 | Select 29, 58 and 90 cm on the mock UL-102 record | Only the mocked 90 cm original shows in Available. Changing size changes price policy, status and inquiry | **Pass** 2026-12-15, `tests/art-experience.v2.ts` and `tests/physical-originals.test.ts` on fixture B |
| T02 | Open C with script, film or model unavailable | Factual HTML, meaningful photo and an inquiry route. No empty tabs | Unrun |
| T03 | Play A from the opening and open the linked work | Within two taps see real Adrian, captions and exact duration. Return resumes time. Narration and poetry never overlap | Unrun |
| T04 | Publish E as a dated series talk and open a shared chapter from the essay | Correct scope, poster and transcript. A single edit updates every relevant surface. Record elapsed editing time | Unrun |
| T05 | Compare A at assembly and separation, then D | Artist verifies outline and layer order. Visitor identifies real, 3D and internal light. Test projection only if a real example is cleared, otherwise record it as deferred. Static fallback works | Unrun |
| T06 | Open UL48-placed via a permitted city, then choose UL48-ready via Available. Return from Grid to Wall | UL48-placed stays collected. No fabricated placement for UL48-ready. The design, filters and prior position survive | Unrun |
| T07 | Sell UL48-ready before registration, then withdraw UL48-placed city independently | All stock actions update, links survive, withdrawn placement disappears and no restricted data appears | Unrun |
| T08 | Start a commission from D, then compare a ready piece | Test message names the intended subject, optional effect and selected context only. No accidental sale or hold | Unrun |
| T09 | Check old routes and mobile release gates | QR, Atlas, old article and private links work. No indexing of restricted records. Test suite and manual results linked | Unrun. Baseline found private token pages marked index ([baseline](baseline.md#findings-to-act-on)) |
| T10 | Performance on the opening and one work page, phone | Mobile LCP at most 2.5 s, CLS at most 0.1, first screen under 600 KB transferred | Unrun |
| T11 | Share and SEO | Raw HTML of each new route has its own title, description and image. No "wall art" anywhere, no "oracle" on art-series pages | Unrun |
| T12 | Accessibility | axe reports no serious issues, reduced motion works, keyboard reaches every action | Unrun |

## Evidence log

For each attempt append date, test ID, commit, device and browser, fixture aliases, observed result, pass or fail, sanitized evidence link, next correction and owner. Record blocked checks explicitly. Never paste private links, messages or screenshots of real accounts.

2026-12-15 · T00 · Adrian-Website `e467f5c`, mandalacodes `ad6882c` · Linux container, Node 22, Playwright Chromium at 390 px · fixtures B, A, C and fallbacks · Plan reachable from AGENTS.md and CLAUDE.md. Route matrix, owners, shared identifiers and baseline checks recorded in [baseline](baseline.md). Fixtures are synthetic, guarded by `tests/art-experience-fixtures.test.ts` (5 of 5 pass). Typecheck passes after a build; unit tests 1,408 of 1,408 with `sqlite3` installed; mobile e2e in baseline · **Pass with notes**: deployed site, Cloudflare settings and live D1 not checked from the container · next: Adrian answers Q06 to Q08 and sets up the v2 preview · owner Adrian, then Claude.

2026-12-15 · T01 and the v2 guards · branch `claude/project-thread-agbsvd` (PR 180) · Linux container, Node 22, Playwright Chromium at 390 and 1440 px · fixture B and an empty stock record, every API stubbed · `npm run test:v2` 36 of 36 (honest availability, collector isolation, banned words, Dissection slider, reduced motion, axe), `tests/v2-framework.test.ts` 18 of 18 (Wander spacing rule, hero ids), unit suite 1,439 of 1,439, typecheck and build pass · **Pass with notes**: images are grey because the media host is blocked in the container; Adrian's phone walk-through still to do · next: Adrian walks the v2 preview on his phone · owner Adrian.

**Next action** · Set up the `v2` branch and its preview database ([v2](v2.md)), then B1a, the physical original record.
