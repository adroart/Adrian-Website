# Version 2 · the build backlog

[Build plan](../art-experience.md) · [Framework](framework/README.md) · [Structure](framework/structure.md) · [Features](framework/features.md) · [Dissection and light](framework/dissection-and-light.md) · [Creation list](framework/creation-list.md) · [Feature sheet](feature-sheet.md) · [Version 2 setup](v2.md) · Written 15 December 2026.

Adrian asked for "a detailed list of all the things we're going to have to build to make this work really well. Structures, formats, all of this. So that when I reset my usage limits, you can just start going and build it tomorrow." This is that list.

**How it fits with the framework.** The [framework](framework/README.md) (written by Fable on 15 December) decides *what* version 2 is: spaces, features F1 to F10 and S1 to S15, routes, the data model, and Adrian's creation list C01 to C35. Its **Phase 1, the skeleton with placeholders, is being built tonight** on `claude/project-thread-agbsvd` and merged into `v2`. This backlog is the *order of work after that*: every ticket for framework Phases 2 and 3, plus the platform, studio and quality work the framework does not ticket. Where the two ever disagree, the framework wins on design and data shape; this file wins on sequence and done-when.

Claude starts at **ticket 0.1** and works down. Each ticket says what to build, where, what it waits on, and how we know it is done.

## Decision · 16 December 2026 · existing photographs only

Adrian: "I do not want the drawing in the layer section in there ... You are also creating a ton of work by taking all of my art and asking me to do front side scale, post back. This is not something available on those, and I'm not going to take thousands of pictures."

- **Every piece uses only the photographs that already exist.** No new per piece photography: no light sets, no raking rings, no edge, side, scale, back or signature shots, no close up strips.
- **No horizontal strip of five close ups** and **no Drawing · Layers · Finished control** on piece pages. A piece page is the existing photograph, the story slot when there is one, and the details.
- **The pull apart lives only on Creation Unfolding**, in The Making and the opening, built from the vector he already has. It is not a section of every piece page.
- **No light rig to buy.** The light study (S3) is parked. It comes back only if Adrian chooses one showcase piece for it.
- Tickets 2A, 3.1 and 3.5 are parked; S4 close ups are dropped; creation list items C07, C11, C12, C13, C15 and C17 are no longer asked for. This overrides the framework where they differ.

## Decision · 16 December 2026 · the pull apart is a showcase, not on every piece

Adrian: "I don't know if I want every single piece to be doing this. It makes it more gimmicky rather than a cool feature on the site where they understand how these things are made."

- The 3D pull apart (S2) is built on **one piece: Creation Unfolding (SIG-105)**, Adrian's choice on 16 December. More may come later, one at a time, and one may be enough. Its home is **The Making** and the opening, where it explains how the works are made. On its piece page it is one quiet option, not the first thing you see. This replaces the framework's first three (Doorways Of The Unknown, Blue Sun, Path of the Ordinary) and its "batches of eight".
- **Source file, received 16 December:** Adrian's Illustrator PDF (2020, Adobe Illustrator 25), six layers named Layer 1 to Layer 6, artboard 36 by 20 inches, the art about 24.4 by 20 inches. It sits in the project's private uploads (`/mnt/project-files/uploads/hearth/bcdb1adf-…`), never in the repo or R2. `build-layer-model` reads it directly: each Illustrator layer becomes one physical layer.
- **Thickness:** each layer is usually 5 mm (Adrian, 16 December), so six layers make about 30 mm before any spacers.
- **Answered (Adrian, 16 December):** no spacers. The back is the full layer with no holes, so order is found from the file: the solid layer is the back, then by decreasing area toward the front. Size does not matter for the study (he has made several sizes); scale to the catalogue's 71 by 58 cm. The piece is made to order, not in stock. Colour the model from the vector's own colours and the existing catalogue photograph. No new photography.
- Every other piece shows its existing photograph only. No Drawing · Layers · Finished control.
- On a chosen piece, Adrian also picks how it is shown: live 3D, or a short pre-made film of the same pull apart (his earlier pick was film only for some). `shipMesh: false` gives film only.
- Adding a piece is Adrian's choice, one at a time. No batches. Supersedes the framework's "batches of eight Universal Language pieces, aim for all 64" and ticket 3.2.
- Morning question 4 (simplified 3D in the browser for every piece) is answered by this: it never runs on every piece.

## Rules every ticket follows

1. **Version 2 only.** Branch from `v2`, merge into `v2`. `main` and the live site are never touched. Commits carry `[CF-Pages-Skip]` until the preview database exists (P1).
2. **Design leads, content follows.** A feature is built and approved on placeholders, then real content drops in through data, never new code per piece.
3. **Evolve Adrian's wording.** Reuse his sentences. The collector wording is locked and never paraphrased.
4. **Light Codes are engravings.** Their control is DRAWING · ENGRAVED. Never glow, never in After Dark.
5. **Honest labels (F7)** on everything that is not a plain photograph.
6. **Cut files stay private.** Layer SVGs, RAW photographs and Blender scenes never enter the repo or the public bucket. The browser only gets a display mesh, rendered frames or stills.
7. **Stock honesty (F6).** "Available" only for a counted row in `physical_originals`; otherwise "confirm availability".
8. **Copy rules.** No em or en dashes, middle dot separators, states in words, no icons, badges or stickers, never the banned two word phrase, never "oracle" on art series pages.
9. **Agents.** Claude builds. Fable is used freely for design review of each feature before it merges. Astra only when Adrian asks.
10. **Every ticket ends with proof.** Screenshots at 390 and 1440 px in the PR, the tests it names, and a line in the [evidence log](evidence.md).

## Where things stand at the start

| Done or in flight | Where |
|---|---|
| Stock record: migration 053, `/api/originals`, `/api/admin/originals`, studio stock screen, `availabilityFor` | PR 180, kept |
| Framework documents | `todo/plans/rebuild/framework/` |
| Phase 1 skeleton: foundations, opening without the parting, See all, Wander v1, piece page with three layers and placeholders, commission doors over the existing inquiry, still globe, Hall, Room and Making routes with placeholders, Reading Room and About restyled, `data/v2/experience.ts` with the five hero pieces, Dissection placeholder (random abstract SVG layers), Light switcher placeholder | `claude/project-thread-agbsvd`, merging into `v2` tonight |
| Codex renders, rounds 2 to 5 (dissection frames, four lights, material close ups) | `todo/plans/rebuild/mockups/` |
| Preview database, Access on previews | **Not done.** Needs a Cloudflare token (morning list) |

## The order at a glance

| Block | What | Waits on | Rough size |
|---|---|---|---|
| 0 | Check Phase 1 landed, close its gaps | tonight's merge | half a day |
| P | Platform: preview, media Worker, data checks, inquiry storage, prerender | 0 (P1 needs the token) | 1 to 2 days, in between other work |
| 2A | Parked: light study only if Adrian picks one showcase piece; close ups dropped | his choice | none now |
| 2B | Story slot and one player (S5, F8) | 0 | 1 day |
| 2C | 3D runtime and Dissection (F9, S2), then the parting on the opening | 0, P3 | 3 days |
| 2D | Wander final (S6) | 0, cut outs | 1 day |
| 2E | Live globe (S11) | 2C runtime | 1 to 2 days |
| 2F | Room view and True size (S9, S8) | 0 | 1 day |
| 2G | Held (S13) and the conversation upgrade | P4 | 1 day |
| 2H | The Hall (S10) | 2C runtime | 2 days |
| 2I | The Making and stations (S14), cabinet drawers (S15) | 0 | 1 day |
| ST | Studio screens for Adrian | P4, 2A, 2B | 2 days |
| 3 | Content fill and later features | Adrian's assets | ongoing |
| Q | Speed, accessibility, sharing, rehearsal, launch readiness | all | 1 to 2 days, then every ticket |

```
0 ──┬── 2A ── 2B ──────────────┐
    ├── 2C ──┬── 2E            ├── ST ── 3 (ongoing)
    │        └── 2H            │
    ├── 2D   2F   2I           │
    └── P ─────── 2G ──────────┘
Q runs on every ticket, and as a block before rehearsal
```

2A to 2I follow the framework's build order. Anything not blocked may run in parallel; when in doubt, take the lowest number.

---

## 0 · Start of day

**0.1 Check Phase 1 landed.** Pull `v2`. Confirm every route in the framework site map answers with the flag on, and the live site is unchanged with it off. Run `npm run test:unit`, `npm run typecheck` (after `npm run build`), `npm run test:v2`, `npm run test:e2e`.
- Done when: a dated "Phase 1 check" line at the top of this file lists what passed and any gap. Gaps become tickets 0.2 onward, ahead of everything else.

**0.2 Placeholder kit, made reusable.** Turn tonight's random SVG layers into `scripts/v2/make-placeholder.ts` that writes a full fake `WorkExperience` for one fake work (layers and a story with a silent clip and captions), all keys marked `fixture`. Every later ticket is built and reviewed on this before real content exists, exactly as Adrian asked ("some random SVG, you don't have to use my art").
- Done when: the same seed gives identical files; with `isPreview()` false, no fixture can render (unit test); every fixture renders the word PLACEHOLDER beside its honest label.

**0.3 Fable review of the skeleton.** One pass by Fable over the Phase 1 screenshots at 390 and 1440 px against the framework and Adrian's picks. Fixes that are layout or type only are done now; anything bigger becomes a ticket.
- Done when: the review is saved as `todo/plans/rebuild/framework/review-phase-1.md` and its small fixes are merged.

---

## P · Platform

**P1 Preview environment.** Preview D1 `adrian-website-preview` with every migration applied, `[env.preview]` in `wrangler.toml` repeating every non inheritable binding (D1, R2, Durable Object), Cloudflare Access on preview deployments, optional `v2.adrianrasmussen.com`. Steps in [v2](v2.md).
- Waits on: a Cloudflare API token in the cloud environment and `api.cloudflare.com` allowed (morning list 1).
- Done when: a `v2` deploy opens at its preview address only through Access, `/api/originals` reads the preview database, production D1 shows no writes from it, and commits stop needing `[CF-Pages-Skip]`.

**P2 Media Worker for v2.** The three changes in [structure, Where media lives](framework/structure.md): add widths 900, 1600, 2400 to `SIZES`; pass `Range` through to R2 for non image keys (film and GLB need it); confirm year long cache and the never overwrite rule (`-v1` names). Worker is deployed by hand (`wrangler.media.toml`).
- Done when: a unit test for `workers/media.js` covers a ranged request returning 206 with the right bytes; `curl -r 0-99` against a test key returns 206 after deploy (Adrian or a token holder deploys).

**P3 `check-experience`.** `scripts/v2/check-experience.ts`, run in `npm run build` on `v2`. Fails when: a model has no `approvedOn`; a ring is not eight frames; a media key is missing from the R2 listing (skipped offline with a warning); a layer stack disagrees with `pricingFactors.layerCount`; a speech story has no captions; any key ends in `.svg` under `model/` or points into a private folder; a Light Codes work has `layers`.
- Done when: each rule has a failing fixture in `tests/v2/check-experience.test.ts`.

**P4 Store inquiries.** Migration `054_inquiries.sql`: `id, door ('original','spaces','personal','viewing'), work_id, size, original_id, show, light, clip_t, held_json, answers_json, name, email, created_at, status ('new','replied','closed'), availability_at_submit`. `/api/inquire` writes the row, rechecks availability with `availabilityFor`, and still sends the email as today. Rate limit reuses `003_rate_limit.sql`.
- Done when: a unit test submits each door; a piece sold between page load and submit is stored and emailed as "confirm availability"; no private field ever reaches a public response.

**P5 Prerender and sitemap for new routes.** Extend `scripts/prerender-meta.ts` and `public/sitemap.xml` generation for `/room/:slug`, `/gallery`, `/making`, `/making/:entry`, `/commission/*`. Each gets its own title, description and share image; Universal Language descriptions mention mandalacodes.com.
- Done when: raw HTML of each route carries its own head (T11), and token pages are noindex (fixes the baseline finding).

**P6 Device tiers hook.** Confirm `useCapability()` (framework) returns Full, Light or Still from WebGL2, `navigator.deviceMemory`, `saveData` and reduced motion, and can be forced with `?tier=` in preview for testing.
- Done when: Playwright runs each signature feature once per forced tier.

---

## 2A · Light study (S3) · parked

**Parked 16 December:** no per piece photography. Kept here only in case Adrian chooses one showcase piece for it. The close ups strip (2A.3) is dropped.

- **2A.1 Mood switch.** Four words under the work: Morning · Raking · Evening · Gallery (F4). Aligned images stacked, cross faded on opacity. Raking is ring frame `10:30`. URL `?light=`.
- **2A.2 The lamp.** "Move the light": eight detents round the clock, quick dissolve between ring frames so there are never two shadows. Drag on phone, pointer on desktop, eight tap positions with reduced motion. Label `PHOTOGRAPH · 8 LIGHT POSITIONS`. Ring loads on first touch.
- **2A.3 Close ups.** Native scroll snap strip of five macros (grain, edge, detail, back, signature), one line each, tap opens `ZoomableImage`.
- **2A.4 `build-light-set`.** `scripts/v2/build-light-set.ts`: reads the eleven frames of the capture recipe, colour balances from the grey card frame, aligns all frames to the Gallery frame (feature match, then crop), writes WebP at 900, 1600, 2400 and the R2 keys in the framework's naming, and prints the `light` block for `experience.ts`. Runs on Creation, where the RAW files are.
- **2A.5 Engraving mode.** On Light Codes, the control reads DRAWING · ENGRAVED and the lamp is the main view.
- Waits on: 0. Real content waits on C11, C12, C13.
- Done when: on the placeholder set, switching moods is instant after first load and moves nothing on screen (zero layout shift); the ring dissolve shows no double shadow in frame by frame screenshots; a work with no light set shows no light words at all; a Light Codes work never shows ember or glow words (test).

## 2B · Story slot and one player (S5, F8)

- **2B.1 One player.** Grow `components/MiniPlayer.tsx` into `components/v2/player/OnePlayer`: one active source across film, voice and poetry; real duration printed before the tap; captions on by default for speech; time kept on return; nothing plays without a tap.
- **2B.2 Story slot.** Lookup order: the work's own `storyIds`, then a story whose `scope.series` matches, then `relatedStorySlug` as a text story. The slot names what it is and says when it is a series story. Absent when empty.
- **2B.3 Story pipeline.** `scripts/v2/build-story.ts`: from a phone video or voice memo, makes 720p H.264 MP4 (or 128 kbps M4A), a poster, WebVTT captions and a markdown transcript (speech to text run on Creation; Adrian checks the text), and writes the `Story` record.
- Waits on: 0, P2 for range requests on real film.
- Done when: T03 passes on the placeholder clip; one mandala series story appears on every mandala; narration and poetry never overlap.

## 2C · 3D runtime and Dissection (F9, S2)

The headline feature. Built and approved on the placeholder first; Adrian's vector files drop in later.

- **2C.1 Runtime.** `components/v2/three/Canvas3D` is the only file that imports three.js and react-three-fiber. Lazy chunk about 180 KB compressed, requested when a 3D part is within one screen or on intent. Meshopt and KTX2 decoders. One canvas for the page. Drops to Light or Still tier silently on failure.
- **2C.2 Dissection viewer.** Slider and tap on phone, scroll linked on desktop. Drawing (display drawing), Layers (meshes part on the depth axis by real thickness and gaps, each named in thin capitals, tap a layer for its sentence), Finished (closes and lands exactly on the photograph). Label `3D CONSTRUCTION STUDY`. URL `?show=`.
- **2C.3 Lower tiers.** Light tier scrubs 48 frames with the same slider; Still tier shows drawing, parted and photograph stills with the layer list. Reduced motion gets Still.
- **2C.4 `build-layer-model` (the pipeline for Adrian's files).** `scripts/v2/build-layer-model/` with a Blender Python script run headless on Creation:
  1. Input from a private folder on Creation (`private/layers/<workId>/`): one SVG per layer in millimetres on one shared artboard, plus `layers.csv` (order back to front, name, material, thickness mm, gap mm, finish, one sentence).
  2. Import, close open curves, fix holes, duplicates and winding, extrude each layer to its thickness, stack with real gaps, one mesh per layer named by number.
  3. Make it a **display mesh**: simplify outlines past cutting accuracy, drop alignment holes and hidden joinery, normalise units.
  4. Texture: the vector's own fills on the fronts (or the existing catalogue photograph), a dark burned edge on the sides, a plain wood tone on the backs. Bake contact shading for the closed state.
  5. Export GLB with Meshopt and KTX2 in a phone size (about 1.5 MB) and a desktop size (about 3 MB), plus 48 frames and three stills from the same scene, with `-v1` names.
  6. Overlay check: the closed model at 50% over the existing catalogue photograph. Fail the build if outlines differ by more than about 1 mm at full size.
  7. Write the `layers` block for `experience.ts` without `approvedOn`. Adrian looks on his phone and says yes or no (C08); only then is the date added.
- **2C.5 The parting on the opening.** Once Creation Unfolding has an approved model, the opening's First Line continues into the layers parting and closing once, skippable, then the page.
- Waits on: 0, P3. Real content waits on C05, C06, C08 and the morning questions 1 and 4.
- Done when: the placeholder parts and closes at 60 fps on desktop and a steady 30 on a four year old phone (or drops a tier); with WebGL blocked the page shows the Still tier and no error; `dist/` contains no SVG layer file, RAW or `.blend` (test); the first screen of the piece page loads no 3D code.

## 2D · Wander final (S6)

- **2D.1 Cut outs.** `scripts/v2/cutout.ts`: background removal for the white backdrop photographs (mandalas, Lotus Stands), PNG with alpha, served as WebP. Adrian looks through them once (C16).
- **2D.2 `build-hang`.** `scripts/v2/build-hang.ts` lays out `data/v2/hang.ts` by series and true size with the spacing rule (gap at least 1.5 times the larger width), then hand adjustable.
- **2D.3 Final canvas.** Zoom steps image sizes 200, 400, 800, 1600; only works near the view mount; arrow key order; "See all" always one tap away.
- Done when: the spacing test passes; 173 works pan smoothly on a mid range phone; Back returns to the same place and zoom.

## 2E · Live globe (S11)

- Gold lines on bronze, 15 degree graticule, Natural Earth 1:110m coastlines (`data/v2/globe/`), one light per public placement from `/api/atlas`, the studio ember and Adrian's venue list (`venues.ts`) as a separately labelled source. Globe foot as six pre-rendered rotations with lights drawn on a 2D canvas.
- Waits on: 2C.1 runtime. Venue list waits on C33.
- Done when: T06 and T07 pass; Available mode never changes a light (test); the foot never loads 3D; no idle turning under reduced motion.

## 2F · Room view and True size (S9, S8)

- **2F.1 Room view** at `/room/:slug`: the cut out on a real photographed wall at computed scale, day or evening, shadow matched to the room's light. Label `ROOM STUDY`. Rooms in `data/v2/rooms.ts` with wall width and two reference points.
- **2F.2 True size**: a region at real size after a one time bank card calibration stored on the device; `APPROXIMATE SIZE` until then.
- Waits on: 0. Real rooms wait on C26.
- Done when: a 10 cm detail measures 10 cm on a calibrated phone (within 3 mm); only valid sizes can be hung.

## 2G · Held and the conversation upgrade (S13, S12)

- **2G.1 Held tray**: `localStorage` key `v2.held` `{ v: 1, items: [{ workId, size, show, light, clipT, addedAt }] }`, at most twelve, appears after the first save, never in collector spaces, shows exactly what will be sent.
- **2G.2 Doors write to P4**: both doors and "Ask about this original" store the inquiry with its door, piece, size, view, light and held items.
- Waits on: P4.
- Done when: T08 passes; nothing is sent without the review step; a commission never creates a hold; an unknown tray version is discarded safely.

## 2H · The Hall (S10)

- One hall model with baked light (`model/hall/<id>-v1.glb`, about 1 MB, built in Blender on Creation), `data/v2/halls.ts` with up to twelve works and wall positions, camera on a spline driven by scroll or drag, only the three nearest works at full texture. Light and Still tiers get the strip on a wall image. Label `VIRTUAL HALL`.
- Waits on: 2C.1.
- Done when: comfortable on a phone (no camera roll, no sudden speed); Forward and Back are real buttons; each stop is a link in document order.

## 2I · The Making and the drawers (S14, S15)

- Five stations Drawn · Cut · Painted · Assembled · Lit with a sticky figure and scroll driven cross fades; the Dissection embedded at Assembled when the station work has one. The Bench journal as dated entries under `/making/:entry`. Cabinet drawers on `details` elements for Light Codes.
- Waits on: 0. Real content waits on C18, C21, C30.
- Done when: the placeholder walk works end to end without JavaScript for the drawers; one placeholder journal entry plays with captions.

---

## ST · Studio screens for Adrian

Under `/admin`, using the existing admin session. Phone first, one task per screen, each under a minute.

| Ticket | Screen | Does | Writes |
|---|---|---|---|
| ST1 | Stock (exists) | Count a piece, change status, a few at a time | `physical_originals` |
| ST2 | Inquiries | Read, mark replied, see the exact piece, size, view, light and held items | `inquiries` (P4) |
| ST3 | Approvals | See each new model, drawing and cut out over its photograph on the phone, tap yes or not yet | sets `approvedOn` through a D1 overlay `experience_approvals` (migration 055) read by the build |
| ST4 | Stories | Upload a voice memo or film, check the transcript, attach to works or a series | R2 plus `stories` overlay |
| ST5 | What is missing | For each work, which creation list items exist and which feature each would unlock next | read only |
| ST6 | Bench entry | Post a dated entry with one clip, memo or photo and a few lines | `bench_entries` |

- Done when: in a rehearsal Adrian does each on his phone in under a minute; each write records who and when.

---

## 3 · Content fill and later features

From the framework's Phase 3, ticketed:

- **3.1** Dropped: no light sets or close ups per piece.
- **3.2** More layer models only when Adrian picks a piece for it. The pull apart is a showcase on a few chosen pieces, never a feature on every piece (see the decision below).
- **3.3** Four series stories (C24), one per series, shared by every piece.
- **3.4** Camera AR in the room view with `<model-viewer>`, GLB and a USDZ copy.
- **3.5** Parked: surface map lamp for engraved plates: a continuous lamp computed from the eight ring frames.
- **3.6** One hall per series at `/gallery/:hall`.
- **3.7** After Dark, The Table, Worn and Walk In, each when its content exists (C35, C27 and the book's shot list).
- **3.8** Join `/atlas` with the collector field page when `livingLegacy` turns on, keeping the locked wording.

---

## Q · Quality, every ticket and before rehearsal

**Q1 Budgets** (framework): first screen under 600 KB with no 3D code; 3D chunk about 180 KB once; LCP at most 2.5 s, INP at most 200 ms, CLS at most 0.1 on a throttled phone. `npm run perf:v2` (Lighthouse CI) writes results into the evidence log (T10).

**Q2 Guards** (framework table): honest label, availability, spacing, banned words, collector isolation, first load, fallback, private files. Each is a test in `npm run test:v2` before the feature it guards merges.

**Q3 Accessibility** (T12): axe clean on every v2 route, keyboard reaches every action, captions on every speech, contrast at or above 4.5:1 for every v2 pair, every motion has a still.

**Q4 Visual snapshots.** Playwright screenshots of every space at 360, 390 and 1440 px on placeholder data, compared on each PR so an unrelated change cannot quietly break a space.

**Q5 Phone rehearsal.** On the preview (P1), through Access: a buyer, an earlier caretaker, a patron and a designer, each sent only the link (B6). First confusion recorded and fixed.

**Q6 Launch readiness, not launch.** Route parity against the B0 matrix, QR redirects, old article links, the flag flip as one reversible line. Launch is Adrian's call and is not in this backlog.

---

## Formats in one place

What every pipeline above produces, so nothing is guessed on the day.

| Thing | Format | Size target | Made by |
|---|---|---|---|
| Existing photographs | WebP at 900, 1600, 2400 wide via the media Worker | under 250 KB at 1600 | media Worker |
| Cut outs | PNG with alpha in R2, served WebP | under 200 KB at 1600 | `cutout` |
| Display drawing | one SVG per work, `data/v2/drawings/<id>.svg` | under 15 KB | Claude traces, Adrian approves (C09) |
| Layer model | GLB, Meshopt geometry, KTX2 textures, phone and desktop | about 1.5 MB and 3 MB | `build-layer-model` |
| Dissection frames | 48 WebP frames at 900 wide | about 1.2 MB total | same Blender scene |
| Dissection stills | three WebP | about 300 KB total | same Blender scene |
| Hall | GLB with baked light | about 1 MB | Blender on Creation |
| Film | MP4 H.264 720p, poster WebP, captions WebVTT, transcript markdown | about 1 MB per 10 s | `build-story` |
| Voice | M4A AAC 128 kbps, captions, transcript | about 1 MB a minute | `build-story` |
| Globe | Natural Earth 1:110m TopoJSON | about 100 KB | once |
| Records | `data/v2/experience.ts`, `stories.ts`, `hang.ts`, `halls.ts`, `rooms.ts`, `making.ts`, `globe/venues.ts` (framework data model) | | Claude, checked by `check-experience` |
| Inquiries, approvals, bench | D1 migrations 054 and 055 | | P4, ST |
| Visitor state | URL (`?view ?show ?light ?size`) and `localStorage` `v2.held` v1 | | 2G |

---

## Assets only Adrian can make

The full list, with timings and why each matters, is the framework's [creation list](framework/creation-list.md) (C01 to C35, and its "starter set" of twelve steps). This table adds **what to hand over and where**, so Claude can pick each up without asking. Nothing here blocks building: placeholders stand in until each arrives.

| Creation list | Hand over as | Put it | Claude then runs |
|---|---|---|---|
| C05, C06 Layer outlines and sheet | One SVG per layer in mm on one shared artboard, plus a short table: order back to front, material, thickness mm, gap mm, finish | Private folder on Creation, `4 Coding/private/layers/<piece>/`. Never GitHub | `build-layer-model` (2C.4) |
| C28 Layer names | One voice memo naming each layer with one sentence | Same folder | `build-story` for the transcript, names into the layer sheet |
| C08, C09, C16, C32 Approvals | A yes or not yet on your phone | Studio Approvals screen (ST3), or a message until it exists | Adds the approval date |
| C20, C21, C23, C24, C25 Film and voice | Phone or DJI files as shot, voice memos as M4A | `4 Coding/private/story/<name>/` | `build-story` (2B.3) |
| C22 Portrait (optional) | Full resolution JPG or HEIC | `4 Coding/private/photos/` | resize, cut out, place |
| C26 Three walls | A straight on photo of each wall, plus its measured width and two marked points | `4 Coding/private/rooms/` | rooms in `data/v2/rooms.ts` |
| C18 Five stations | Five frames from one locked camera across one build, one sentence each | `4 Coding/private/stations/<piece>/` | stations in `data/v2/making.ts` |
| C01, C02, C03 Counts and sizes | Counts in the Stock screen; sizes as a message | Studio, or message | stock and `physical` facts |
| C27, C31, C33 Space, commission story, public venues | Photos plus a short note (venue, date, your role, credits, client's yes) | `4 Coding/private/projects/` | Walk In, doors, `venues.ts` |
| Optional 3D scan, objects only | Phone scan app export, GLB or USDZ | `4 Coding/private/scans/` | Later, for Lotus Stands and jewelry. Not for layered pieces |

## Morning list (only what truly needs Adrian)

1. **Cloudflare token.** Add `CLOUDFLARE_API_TOKEN` (Pages and D1 edit) to the project's cloud environment and allow `api.cloudflare.com`, so the private v2 preview with its own database can be made (P1). Everything else builds without it.
2. One framework question ([creation list, end](framework/creation-list.md)): whether the 90 cm Doorways Of The Unknown is in the studio to photograph. (Answered already: files are Illustrator, layers usually 5 mm, 3D is never on every piece, and Light Codes are engravings today though Adrian can make some with more than one layer later.)

Everything else has a default and goes ahead.
