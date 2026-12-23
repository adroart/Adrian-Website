# Decisions and open choices

[Build plan](../art-experience.md) · Initial review 15 December 2026

The artist determines intent. The current collector master governs the established keeper journey. Verified stock and media permissions govern what can be displayed. These written decisions take precedence over older design studies. Code observations describe a baseline, never live inventory. Raise a conflict affecting consent, rights or publication before releasing that feature.

## Artist direction to preserve

| ID | Decision | Practical consequence |
|---|---|---|
| D01 | Sell finished originals and attract ambitious personal commissions. | Both routes are visible from the first screen. Architectural collaboration has its own evidence and inquiry. Digital fabrication files stay private. |
| D02 | Refined, dramatic, contemporary. Aim for roughly 70% material warmth and 30% advanced interaction. | Preserve actual pigments. Give one work room to breathe. Scale, light and precise transitions deliver the drama. |
| D03 | The Atlas ties available originals, connections and dreams together. | Visitors can move from a design to its family and available examples. Public dreams stay on their permitted record. A keeper can return directly without shopping. |
| D04 | Give the artist a face, a voice and a continuing practice. | Show actual film visibly. A series talk can support many pieces. One photo remains enough for a useful work page. |
| D05 | Explain the physical work honestly. | Identify models and room previews. Show real work at true scale. Never imply an installation, testimony or production process from a render. |
| D06 | Phone-first and easy to share. | Each subject works as a direct link with useful text and a next action. Visitors may skip motion entirely. |
| D07 | Every physical artwork is an original, including those in editions. | Use original work or original work, edition number where documented. Never label these reproductions. Confirm uniqueness, painting and finish individually. |

## Pilot defaults to test

P01 · Use Wall, Globe and Grid as views of one selection. Available is an independent filter. Keep the names provisional. Map the existing domains before choosing integration mechanics.

P02 · Use the opening hierarchy in [Experience](experience.md). No automatic sound, required introduction, floating menu of features or persistent animation. Test the ordinary phone view before adding desktop controls.

P03 · Start with inquiries and approved price guidance. A visitor can ask about a particular size and finish without an account. Retain current launch flags. Defer full spatial navigation, camera AR, bulk 3D conversion, recommendation engines and checkout.

## Decisions before real content ships

| ID | Question | Owner | Until resolved |
|---|---|---|---|
| Q01 | Which signature work, film, story and installation can be shown? | Adrian and studio | A fixture may prove behavior only. Record rights and scope in the private media system. |
| Q02 | Which physical originals, regions and dispatch routes are confirmed? | Studio stock lead | Use Confirm availability. Suppress unverified stock from Available. |
| Q03 | Which asking prices and commission examples can be published? | Adrian | Explain cost drivers and invite an estimate. Never infer prices from the smallest size. |
| Q04 | Which existing cross-domain selection parameters and public data are safe? | Engineering | Use public IDs and an allowlisted return route. Test the bridge before changing domains. |
| Q05 | Can a particular keeper record or dream be shown? | Registry and consent checks | Hide anything unverified. Follow the existing collector master, including access gates. |
| Q06 | Do the current public prices stay? | Adrian | **Resolved 2026-12-15: yes.** Keep the published prices, including "From" on pieces with sizes, "Originally" on sold work and the product JSON-LD. v2 may still highlight the selected size |
| Q07 | Who counts physical stock for the records marked ready to ship? | Adrian | **Resolved 2026-12-15: Adrian, as time allows, no date.** v2 shows Confirm availability for every record not yet counted, and B1a must let him add counts a few at a time |
| Q08 | Who owns stock, media rights, prices, publishing, rollback and consent review? | Adrian | **Resolved 2026-12-15: Adrian owns all of it.** Read every role in these documents ("studio stock lead", "editor", "studio") as Adrian. Agents build, test and propose |

## Independent review · 15 December 2026

A second model (Claude Fable) read the plan against the code on 15 December 2026 and raised 25 points. The ones below are verified against the code and adopted as proposals. Adrian can reject any of them; until then the build follows them. Full baseline in [baseline](baseline.md).

| ID | Gap | Proposal |
|---|---|---|
| RV01 | No physical original or runtime stock exists. Availability is three work-level states compiled into the bundle (`types.ts:1`), so a sale needs a deploy | Add **B1a**: a D1 inventory table keyed by physical id (design id, size, status, region, confirmed date, confirmed by) with an edit screen in the studio. Public pages read status at runtime; the catalogue keeps the description |
| RV02 | Build on the live site is risky | Build on the `v2` branch with its own preview database. See [v2](v2.md) |
| RV03 | Inquiry sends one piece by email and stores nothing (`functions/api/inquire.js`). Context travels in router state, so refresh and cross-domain arrivals lose it | B5 carries the selection in the URL (catalogue id, edition, size, original id, clip time), stores the inquiry in D1, and rechecks availability on the server |
| RV04 | "Saved" does not exist for guests. Saving needs an account | B5 adds a local short list on the device, no server sync in the pilot |
| RV05 | B5 depends on B2 + B4, yet T08 starts from the light study built in B3, and the inquiry does not need B4 | B5 depends on B1 + B3. Returning a saved selection across views is a B4 follow-up |
| RV06 | Film storage and the media record are undefined | Pilot film records are a typed file. Video in R2 at 720p, captions as WebVTT, transcript as markdown. The phone upload tool is deferred |
| RV07 | `/viewing/:token` is built around a reading chart (`migrations/003_viewings.sql`), not a short list of works | Confirm in B5 whether a viewing can show up to three works without a chart. If not, Adrian's reply is a plain email in the pilot |
| RV08 | Performance, share preview, accessibility and SEO rules have no test, and several tests have no pass threshold | Add T10 to T12 in [evidence](evidence.md). Add a unit test that fails on "wall art" anywhere and "oracle" on art-series pages, since the plan introduces a "Wall" view. Never put "Wall" beside "art" in titles or meta |
| RV09 | No moderation or takedown path for a public dream linked from a sales surface | No approval step: a dream shows when its caretaker places it, and Adrian tends after publication, never edits. Removal takes effect on the next request, and the record carries a contact line. Per Adrian's ruling "an approval step demotes the project" (`canon/rulings.md` G18). Rewritten 16 December 2026, replacing an approval step that came first |
| RV10 | Voice notes and photo uploads appear in experience.md and production.md while B5 defers uploads | Pilot accepts text and links only |
| RV11 | Light works have no data task; no record sets `illuminated`, so the Illuminated page grid is empty | B3 starts with Adrian listing the works with built-in light and the clip for each |
| RV12 | Scope is large for one person, and every fixture A to F waits on content | Pilot is B0, B1 with B1a, B2 with one existing clip, and Grid with Available. B3 starts after Adrian confirms a complete cut stack |
| RV13 | Small fixes: `/qr/:code` should read `/qr/<number>`; plan copy uses en dash ranges and bullet separators, which CLAUDE.md forbids in UI copy | Corrected in production.md. Normalise wording before it is copied into components |

Not adopted yet, needs Adrian: whether Wall and Globe stay on mandalacodes while Grid and Available live here (the review's proposal; the B0 identifier map supports it).

## Revision log

2026-12-15 · D02/D03/D04 · Independent review identified that the earlier Direction PDF promoted a crowded composite while later feedback rejected it. V03 now governs the exploded midpoint only. The new pilot separates the signature film from the Universal Language fixture, replaces several competing play labels and removes the assumption that a globe marker indicates availability. Recheck T01 through T06.

2026-12-15 · B0 · Adrian asked for a version 2 that keeps the live site up, and for an outside review of the plan · previous rule: build plan assumed work lands on `main` behind launch flags · replacement: build on the `v2` branch with a preview database ([v2](v2.md)), adopt review proposals RV01 to RV13 pending Adrian, add Q06 to Q08, record the B0 baseline ([baseline](baseline.md)) and the Claude and Astra split ([agents](agents.md)) · affects B1 to B6, T00, T08, new T10 to T12.

2026-12-15 · Q06 to Q08 · Adrian in the project thread · open questions · public prices stay, Adrian counts stock as time allows, Adrian owns every role · affects B1, B1a, T01.

2026-12-15 · Phase 1 skeleton · framework (structure.md) and Adrian's picks · previous rule: PR 180 screens (Opening, WorkPage, CollectionGrid) · replacement: the framework's rooms behind `LAUNCH_FLAGS.artExperience`, display capitals in Jost 300 inside `.v2`, Dissection and Light as labelled preview placeholders (Adrian: "don't build [the 3D] anymore, just have a placeholder"), `/collection` redirects to See all · affects T01, the v2 suite · PR 180.

2026-12-16 · The globe and its grid lines · Adrian in the project thread ("I like the horizon, I like number 8, and I also like the pull back ... there should be grid lines where all of the artworks connect to each other"; earlier, the thread "looks kind of strange") · previous rule: the thread, one brass hairline from each work to its light on a small SVG globe (atlas-woven.md section 3, never built) · replacement: one canvas globe (`components/v2/foundation/globe/`): the horizon (G2) as the foot of every page, number 8 turning behind the piece, number 7 the pull back on the opening's One piece, the same globe on the Atlas, all with brass great-circle grid lines joining every light; no thread anywhere; preview only, a labelled sample set of lights · affects the v2 suite (globe, pull back, reduced motion tests), tests/v2-globe-network.test.ts · branch claude/project-thread-agbsvd.

Future entry format: date · decision ID · authority or evidence · previous rule · replacement · affected surfaces and tests · PR.
