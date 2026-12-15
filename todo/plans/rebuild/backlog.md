# Version 2 · the full build backlog

[Build plan](../art-experience.md) · [Design book](design/fable-direction.md) · [Adrian's picks](design/picks.md) · [Decisions](decisions.md) · [Version 2 setup](v2.md) · Written 15 December 2026 for the next building day.

Adrian asked for "a detailed list of all the things we're going to have to build to make this work really well. Structures, formats, all of this. So that when I reset my usage limits, you can just start going and build it tomorrow." This is that list. Claude starts at **Phase 0, item 0.1** and works down. Each item names what to build, where it lives, what it waits on and how we know it is done.

Visual version of this page: see the link in the project thread ("Version 2 build backlog").

## Rules every item follows

1. **Version 2 only.** Work branches from `v2` and merges into `v2`. `main` and the live site are never touched. Commits carry `[CF-Pages-Skip]` until the preview database exists (0.3).
2. **Design leads, content follows.** Build every space so it looks finished with placeholder art, then real assets drop in without code changes.
3. **Evolve Adrian's wording.** Reuse his sentences from the current site and the locked collector wording. Never paraphrase the collector screens.
4. **Light Codes are engravings.** Never glow, never in After Dark.
5. **Honesty labels.** Every image that is not a plain photograph carries one of: `PHOTOGRAPH`, `STUDY FROM THE PHOTOGRAPH`, `3D CONSTRUCTION STUDY`, `ROOM STUDY`, `TECHNIQUE STUDY`.
6. **No fabrication files in the browser.** Adrian's vector cut files stay private. The browser only ever gets simplified display drawings or pre-rendered frames.
7. **Stock honesty.** "Available" only for a counted row in `physical_originals`. Otherwise "Confirm availability".
8. **Copy rules.** No em dashes, no en dashes, middle dot separators, states in words, no icons, badges or stickers, never "wall art", never "oracle" on art-series pages.
9. **Agents.** Claude builds. Fable is used freely for design judgment and reviews. Astra only when Adrian asks or a phone QA pass truly needs it.
10. **Every item ends with proof.** Screenshots at 390 and 1440 px in the PR, tests named in the item, and the [evidence log](evidence.md) updated.

## Built tonight by the design thread (not in this backlog)

The other thread, "Shape the version 2 site design", is producing these overnight on `claude/project-thread-agbsvd`. Phase 0.1 reads them before any building starts.

| What | Where (expected) | How this backlog uses it |
|---|---|---|
| Framework document: every space, its parts and how they connect, written with Fable | `todo/plans/rebuild/design/` | Overrides space layouts below where it is more specific |
| Codex renders round 5: dissection frames D1 to D5, lighting L1 to L5, material close ups M1 to M3 | `todo/plans/rebuild/mockups/round-5/` | Visual targets for 3.1, 3.2 and 3.3 |
| Dissection placeholder (random SVG, not Adrian's art) | design thread branch | Becomes the fixture for 3.1; Adrian supplies the real vector files later |
| Adrian's creation list (what to photograph, film, write) | design thread page | Merged with the format specs in "Assets only Adrian can make" below |
| Morning summary page | design thread | Linked from this backlog's page |

If any of these did not land, the matching item below starts from the design book instead.

## Decisions made for this backlog (reversible, recorded here)

| ID | Decision | Why | Undo cost |
|---|---|---|---|
| BD1 | Headings use **Geist** at weight 200 to 300, uppercase, tracking 0.18em ("thin, widely spaced capitals", Adrian's pick 7). Reading text **Source Serif 4**. Data **Geist Mono**. Canela is not bought | Adrian's pick replaces the serif display. One free family covers headings and controls, no licence question | One token file |
| BD2 | Colour tokens from the design book (void, char, walnut, bone, linen, ink, ash, smoke, brass, brass-deep, ember, kerf). The globe uses a gold between brass and warm bronze (pick 5) | Already measured for contrast | One token file |
| BD3 | PR #180: keep the stock record (migration 053, `/api/originals`, `/api/admin/originals`, admin stock screen), the size in the URL and the tests. Drop `components/v2/Opening.tsx`, `WorkPage.tsx` and `/collection` (Fable review). Rebuild those screens in Phase 2 | Fable's review, Adrian's "not high tech enough" | Revert one commit |
| BD4 | **Dissection in three tiers.** Tier 1 in the browser: each layer as a simplified SVG plane, parted with CSS 3D transforms. Tier 2: pre-rendered Blender frames the visitor scrubs (photoreal). Tier 3, later: a live WebGL model, desktop only, simplified mesh. Tier 1 ships first with a placeholder | Tier 1 is light, works on phones, and never sends a cut file. Tier 2 is the honest photoreal step. Tier 3 only if Adrian wants rotation | None, tiers stack |
| BD5 | **Lighting = real photographs.** The light switcher (Morning, Raking, Evening, Gallery) and the lamp use photographs Adrian takes. A Blender relight is allowed only labelled `3D CONSTRUCTION STUDY` | Design book honesty rule D05 | None |
| BD6 | Media records live as **typed files in the repo** (`data/v2/`), not a CMS, for the pilot. Studio screens for them come in Phase 7 and write to D1 overlays | Matches how the catalogue already compiles; fastest path | Move to D1 later |
| BD7 | three.js is allowed, **only lazy loaded**, only for the globe and dissection Tier 3. Everything else is CSS, SVG and canvas | Keeps the first screen under 600 KB (T10) | Swap library |
| BD8 | The Collection has two views on one page: **Canvas** (a floating museum hang, zoom out to see everything) and **Grid** (finding and buying). The choice lives in the URL | Adrian's pick 3 plus the recommendation he accepted | None |
| BD9 | The gallery hall ("walk in", pick 4) is built first as a CSS 3D corridor that scrolling moves you through, not a game engine | Phone first, no motion sickness, no heavy engine | Upgrade later |
| BD10 | Atlas views are named **Wall · Globe · Index** in the interface; "The Resonant Grid" stays the title of the space | Avoids the collision with the locked proper name | One string file |

## The phases at a glance

| Phase | What | Needs | Size |
|---|---|---|---|
| 0 | Start of day: reconcile, design tokens, app shell, preview | nothing (0.3 needs a Cloudflare token) | 1 day |
| 1 | Structures and formats: every type, manifest, URL and table | 0 | 1 day |
| 2 | Core screens: the Work page in three layers, the Collection (Canvas and Grid), the opening | 1 | 2 days |
| 3 | Signature views: dissection, lighting, true size and room, dusk | 1, 2.1 | 2 to 3 days |
| 4 | The spaces: Sixty-Four, Round Room, Engraving Cabinet, Nave, After Dark, gallery hall, Table, Worn, Bench, Line to Light, Reading Room | 2 | 3 to 4 days |
| 5 | Two commission doors, the Held tray, inquiries, private viewing | 1, 2.1 | 1 to 2 days |
| 6 | Atlas: gold globe with lines, Wall, Index | 1 | 2 days |
| 7 | Studio screens for Adrian | 1, 5 | 2 days |
| 8 | Speed, accessibility, sharing, tests, preview deploy, rehearsal | all | 1 to 2 days, then ongoing |

```
0 ──> 1 ──┬──> 2 ──┬──> 3
          │        ├──> 4
          │        └──> 5 ──> 7
          └──> 6
all ──> 8
```

Phases 3, 4, 5 and 6 can run in parallel once their needs are met.

---

## Phase 0 · Start of day

**0.1 Reconcile with last night.** Read the design thread's framework document, round 5 renders and creation list. Note any conflict with this backlog at the top of this file as a dated line. Check `v2` and PR #180 state.
- Done when: this file has a "Reconciled" line, and any item whose layout changed points to the framework section.

**0.2 Settle PR #180 into `v2` (BD3).** Merge #180, then in one follow up commit remove `Opening.tsx`, `WorkPage.tsx`, the `/collection` route and their tests, keeping stock, inquiry size URL and `tests/physical-originals.test.ts`.
- Files: `components/v2/*`, `App.tsx`, `tests/art-experience.v2.ts`.
- Done when: `npm run test:unit`, `npm run typecheck`, `npm run build` pass; `npm run test:v2` passes for what remains; the live site with the switch off is unchanged against the B0 baseline.

**0.3 Preview environment.** Preview D1 `adrian-website-preview` with all migrations applied, `[env.preview]` in `wrangler.toml` repeating D1, R2 and Durable Object bindings, Access on previews, optional `v2.adrianrasmussen.com`.
- Blocked on: a Cloudflare API token in the cloud environment and `api.cloudflare.com` allowed (morning list item 1). Until then, PRs carry screenshots and Adrian can run `VITE_ART_EXPERIENCE=1 npm run dev` on Creation.
- Done when: a `v2` deploy opens at its preview address behind Access, `/api/originals` answers from the preview database, and production D1 shows no writes from it.

**0.4 Design tokens (BD1, BD2).** One file `src/v2/tokens.css` scoped under `.v2` so the live site cannot change: colours, type scale (from the design book, display faces swapped for Geist thin capitals), spacing scale 4 to 176, motion tokens (tick, set, sheet, passage, draw, develop, scrub), hairline, grain, focus ring. Self host Geist, Geist Mono and Source Serif 4 with `@fontsource` packages, subset Latin, `font-display: swap`.
- Also: update `CLAUDE.md` design system section to describe the v2 tokens as "v2 only until cutover", update the contrast test to cover the v2 pairs.
- Done when: a token sheet page at `/v2/tokens` (dev only) shows every colour pair with its measured contrast, all text pairs at or above 4.5:1, and the live routes still render Cormorant, Lora and Karla.

**0.5 App shell.** `components/v2/shell/`: `V2Layout` (void ground, grain, single lamp falloff), `V2Nav` with the words **Works · Light · Spaces · Stories · Atlas · Commission · Adrian** and a text **Index** page listing every space, `V2Footer`, day and night switch labelled in words, skip link. Routes mount inside the existing `App.tsx` behind `LAUNCH_FLAGS.artExperience`, static routes before `:id` catch alls.
- Done when: every v2 space URL renders an empty shell with its title at 360, 390 and 1440 px; keyboard reaches every link; switching the flag off shows the live site unchanged.

**0.6 Motion kit.** `components/v2/motion/`: `usePassage` (View Transitions API, shared element on the work photograph, 200 ms cross fade fallback), `DrawLine` (SVG stroke draw over 1600 ms), `Develop` (exposure rise over 1200 ms), `useReducedMotion`, `useScrollProgress` (CSS scroll driven where supported). Three verbs only: draw, part, light.
- Done when: a dev page shows each primitive; with reduced motion every one lands in its final state within 200 ms; no scroll is captured.

**0.7 The rule.** `components/v2/Rule.tsx`: the thin vertical centimetre rule scaled to the work on screen, with ticks in Geist Mono, and the 178 cm figure outline for scale.
- Done when: a 29 cm and a 90 cm work show visibly different rules at correct proportion; the rule is hidden from screen readers and the size is stated in text.

**0.8 Placeholder art kit.** `scripts/v2/make-placeholders.ts` generates seeded random SVG art (concentric cut layers, 3 to 9 layers) plus matching PNG "photographs" and "edge" images, written to `public/v2-fixtures/`. Every placeholder is marked `fixture: true` and visibly labelled `PLACEHOLDER` in the interface. This is what Adrian asked for: "some random SVG, you don't have to use my art".
- Done when: running the script twice with the same seed gives identical files; no placeholder can appear when `fixture` filtering is on (production mode test).

---

## Phase 1 · Structures and formats

Everything after this phase reads from these. Types live in `types/v2.ts`, data in `data/v2/`, tests in `tests/v2/`.

**1.1 Work media set.** The single record that says what media a work has. Every field optional, so a one photograph work is still complete.

```ts
type HonestyLabel = 'PHOTOGRAPH' | 'STUDY FROM THE PHOTOGRAPH' | '3D CONSTRUCTION STUDY' | 'ROOM STUDY' | 'TECHNIQUE STUDY';

interface MediaRef {            // one file in R2 via the media Worker
  key: string;                  // R2 key, e.g. 'works/UL-48/edge-01.jpg'
  width: number; height: number;
  alt: string;                  // follows the UL alt text rule where it applies
  label: HonestyLabel;
  rights: 'adrian' | 'client-consented' | 'licensed';
  fixture?: boolean;            // placeholder art, never shown in production
}

interface WorkMediaSet {
  workId: string;               // catalogue id from data/mockData.ts
  cutout?: MediaRef;            // whole silhouette on transparency (WebP with alpha)
  edge?: MediaRef[];            // three quarter and edge-on macros
  displayDrawing?: { svgKey: string; approvedByAdrian: boolean };   // trace for the screen, never the cut file
  lightSet?: LightSet;          // 1.3
  dissection?: DissectionManifest; // 1.2
  turntable?: FrameSequence;    // 36 frames edge-on to face-on
  dusk?: DuskSet;               // illuminated works only
  scale?: { photo: MediaRef; personHeightCm: number };
  room?: { cutout: MediaRef; widthCm: number; heightCm: number };
  story?: string;               // StorySlot id, 1.4
  physicalSizeCm: { w: number; h: number; d?: number };  // for the rule and true size
}

interface FrameSequence { baseKey: string; count: number; width: number; height: number; format: 'webp' | 'avif'; label: HonestyLabel }
```

- File: `data/v2/workMedia.ts`, one entry per work that has more than its catalogue photo.
- Done when: a unit test checks every entry points at a real catalogue id, every non photograph carries a non `PHOTOGRAPH` label, and no `svgKey` path contains a cut file extension (`.ai`, `.dxf`, `.eps`, `.blend`, `.step`).

**1.2 Dissection manifest (the pull apart format).** What the dissection viewer reads, produced by the pipeline in 3.1 from Adrian's vector files.

```ts
interface DissectionLayer {
  index: number;                // 0 = back panel, rising toward the viewer
  name: string;                 // Adrian's name for the layer, shown in thin capitals
  svgKey: string;               // simplified display outline of this layer
  thicknessMm: number;          // real board thickness
  gapMm: number;                // spacer to the next layer
  material: string;             // 'birch ply', 'acrylic', 'walnut veneer'
  finish?: { color: string; textureKey?: string };   // flat colour or a photographed swatch
}

interface DissectionManifest {
  workId: string;
  source: 'vector' | 'fixture';
  widthMm: number; heightMm: number;
  layers: DissectionLayer[];
  frames?: FrameSequence;       // Tier 2 Blender renders, assembled to exploded
  approvedByAdrian: boolean;    // nothing but fixtures show until true
  steps: ['Drawing', 'Layers', 'Finished'];
}
```

- File: `data/v2/dissections/<workId>.json` plus SVGs in R2 under `works/<id>/layers/`.
- Done when: a schema test validates every manifest; layer order is strictly increasing; total depth equals the sum of thickness and gaps within 1 mm of the catalogue depth when one exists.

**1.3 Light set (the lighting format).**

```ts
type LightPreset = 'morning' | 'raking' | 'evening' | 'gallery';
interface LightSet {
  presets: Partial<Record<LightPreset, MediaRef>>;   // one locked camera photograph each
  rakingRing?: { frames: MediaRef[]; anglesDeg: number[] };  // 12 frames, lamp moved round the clock
}
```

- Done when: the viewer (3.2) can show any subset; a work with no light set shows no light control at all.

**1.4 Story slot (pick 6, layer b).** One slot that holds film, voice or text and can be shared across a series.

```ts
interface StorySlot {
  id: string;
  kind: 'film' | 'voice' | 'text';
  title: string;
  subjects: { workIds?: string[]; series?: string };   // one talk can cover many mandalas
  film?: FilmRecord; voice?: VoiceRecord; textMd?: string;
  publishedAt?: string;         // unpublished slots never render
}
interface FilmRecord {
  key720: string; key1080?: string; poster: MediaRef;
  durationS: number;            // printed beside the player
  captionsVtt: string; transcriptMd: string;
  chapters?: { t: number; label: string; workId?: string }[];
  orientation: 'vertical' | 'horizontal';
}
interface VoiceRecord { keyM4a: string; durationS: number; transcriptMd: string; captionsVtt?: string }
```

- File: `data/v2/stories.ts`. Done when: a work page finds its slot by work id first, then by series; a test proves one series slot appears on every mandala page.

**1.5 Physical originals (exists, migration 053).** Extend only if needed: add `edition_number` and `finish` columns in migration 054 if Adrian's counts need them. Public projection stays artwork, size, status and region.

**1.6 Inquiry record.** Migration `054_inquiries.sql`:
`inquiries(id, door TEXT CHECK IN ('original','personal','space','viewing'), work_id, size, original_id, light_preset, clip_ref, held_json, answers_json, name, email, phone, created_at, status TEXT CHECK IN ('new','replied','closed'), availability_at_submit)`. The server rechecks availability on submit and stores what it found. Email to Adrian keeps working as today (`functions/api/inquire.js`), now with a stored copy.
- Done when: a unit test submits each door, the row is stored, the email body names the exact work, size and status, and a sold original submitted after sale is recorded as "confirm availability", not "available".

**1.7 Held tray format (on the device only).** `localStorage['v2.held'] = { v: 1, items: [{ workId, size?, originalId?, lightPreset?, clipRef?, note?, addedAt }] }`, at most 12 items, never synced, cleared by the visitor in one tap.
- Done when: the tray survives refresh, an unknown version is discarded safely, and nothing is ever sent without the review step (5.3).

**1.8 URL contract.** Every state a visitor might share lives in the URL.

| Screen | URL | Parameters |
|---|---|---|
| Work page | `/creations/:slug` (existing) | `size=90`, `layer=drawing|layers|finished`, `light=morning|raking|evening|gallery`, `t=12` (story time), `view=room|true-size` |
| Collection | `/creations` (existing) | `view=canvas|grid`, `available=1`, `series=`, `size=`, `light=1`, `region=` |
| Atlas | `/atlas` (v2) | `view=wall|globe|index`, `work=`, `available=1` |
| Commission | `/commission` | `door=space|personal`, `work=`, `size=`, `from=held` |

- File: `utils/v2/urlState.ts` with parse and build functions and an allowlist. Done when: unit tests round trip every parameter, unknown values are dropped, and Back restores filters and scroll.

**1.9 Space registry.** `data/v2/spaces.ts`: one record per space (id, title, path, light condition, ground void or bone, nav group, gated flag, required media). The Index page and nav read it.
- Done when: every route in the shell comes from this file; a gated space returns the existing gate.

**1.10 Banned words and labels test.** Extend the R08 test across `components/v2/**` and `data/v2/**`: no "wall art", no "oracle" on art-series paths, no "reproduction", "print" or "copy" beside an original, no em or en dashes in strings.

---

## Phase 2 · Core screens

**2.1 The Work page in three layers (pick 6).** At the existing `/creations/:slug`, behind the flag.
- Layer a, **the work**: the photograph develops through its display drawing (First Line), the rule beside it, and a three step control **Drawing · Layers · Finished** with "Show photograph". Drawing shows the display drawing, Layers opens the dissection (3.1) or the depth study, Finished is the photograph.
- Layer b, **the story slot**: film, voice or text from 1.4; hidden entirely when empty.
- Layer c, **details in thin capitals**: size segments, materials, year, one status line in words, price, **View in your room**, **Ask about this original**, "Commission a piece like this". Rows open in place like the collector piece page.
- Desktop: work on columns 1 to 7, sticky; record on 9 to 12. Phone: work up to 78% of the first screen.
- Needs: 0.4 to 0.7, 1.1, 1.4, 1.8. Uses the stock record for status.
- Done when: T01 and T02 pass; a one photograph work, a placeholder dissection work and a story work all look complete; the shared element passage from a Collection tile works; screenshots at 390 and 1440.

**2.2 The Collection, Canvas and Grid (pick 3, BD8).** At `/creations`.
- **Canvas**: works floating in the void at true relative size, spaced like a museum hang (generous gaps, Adrian said the mockup sat too close), pan by drag, pinch or wheel to zoom out and see everything. Deterministic layout from series and size, seeded, so positions never jump. Only visible images load (virtualised). Labels in Geist Mono under each work.
- **Grid**: two columns on phone, four on desktop, square cells with the whole silhouette, filter row **Available · Series · Size · Light · Region**. The count shows only when every item is counted.
- One switch **Canvas · Grid** at the top. Default Canvas on desktop, Grid on phone.
- Done when: switching keeps filters; Back from a work returns to the same place in either view; 150 works pan at 60 fps on a mid range phone (measured in 8.2); keyboard users can move through the Canvas as a list.

**2.3 The opening, First Line.** At `/` behind the flag. One real complete work (default Doorways Of The Unknown, UL 48) on void, its line draws in brass, the photograph develops, title in thin capitals, and three text routes visible at 360 px: **Available originals · Commission a piece · Explore the Atlas**. "Watch Adrian · 1:12" only when a real film exists. Below, in order: Strata (edge photograph, "These are not decoration. They are portals."), Adrian's face and line, five verified originals, the two commission doors, the latest from the Bench.
- Done when: first screen under 600 KB, LCP under 2.5 s on a throttled phone, tap skips the line, reduced motion lands formed, no autoplay sound.

**2.4 Space page template.** `components/v2/space/SpacePage.tsx`: title, light condition, the hang, the label convention, the end of page link to the globe ("Every page ends at the globe", pick 5).
- Done when: every Phase 4 space is built on it.

---

## Phase 3 · Signature views

**3.1 Dissection: pull apart and reassemble (BD4).** `components/v2/dissection/`.
- Tier 1 viewer: each layer from the manifest as an SVG plane in a CSS 3D stack. A horizontal thumb slider "Separate the layers" with the steps **Drawing · Layers · Finished**; at Layers the planes part on the depth axis with real thickness ratios and each is labelled in thin capitals; dragging back reassembles. A gentle tilt follows the pointer on desktop, tilt or drag on phone. Label `3D CONSTRUCTION STUDY`.
- Tier 2 viewer: scrub through the Blender frame sequence with the same slider.
- **Now:** build with the placeholder from 0.8. Adrian supplies the vector files later.
- **Pipeline for Adrian's vector files** (`scripts/v2/dissection/`, private inputs never committed):
  1. Adrian drops files in a private folder on Creation (`4 Coding/private-vectors/<workId>/`): one SVG, AI, PDF or DXF per layer, or one file with one named group per layer, units in millimetres, plus a short note of layer order, board thickness, spacers and material.
  2. `prepare.ts` reads them, normalises units, aligns all layers to one origin, checks for open paths, duplicate contours and winding, and writes a private report.
  3. `simplify.ts` makes the **display outline** per layer: path simplification to about 0.5 mm tolerance, small holes under 2 mm dropped, coordinates rounded, output an SVG under 40 KB per layer. This is a trace for the screen, not a fabrication file.
  4. `manifest.ts` writes the `DissectionManifest` (1.2) with `approvedByAdrian: false`.
  5. Optional Tier 2: `blender/build_stack.py` imports the full private paths into Blender on Creation, extrudes in real units, applies offsets and a restrained bevel, renders 48 frames assembled to exploded at 1600 px, exports WebP. Renders are checked over a straight-on photograph.
  6. Adrian approves the overlay on a private page; only then does `approvedByAdrian` become true and the work show its dissection.
- Done when: the placeholder parts and reassembles at 60 fps on a phone; with reduced motion the steps jump; no cut file extension appears in `dist/`; a test fails if a manifest SVG exceeds 40 KB or has more than 4,000 path points.

**3.2 Lighting viewer.** `components/v2/light/`.
- Light switcher **Morning · Raking · Evening · Gallery** under the work, crossfading between the real preset photographs (1.3), aligned by the locked camera.
- The lamp: with a 12 frame raking ring, pointer (desktop) or tilt and drag (phone) moves the light; the two nearest frames blend in a small WebGL or canvas shader. Label `PHOTOGRAPH · 12 LIGHT POSITIONS`.
- Without photographs the control is hidden; the lamp only moves the ember falloff on the ground and never pretends to relight the work.
- Placeholder: four fixture images rendered from the placeholder art with different gradients, labelled `PLACEHOLDER`.
- Done when: switching is instant after the first load (preload on intent); the ring blend has no visible seam between frames; Light Codes use the raking ring only and never show ember.

**3.3 True size and room view (pick 4).** "See at actual size": fills the screen with a region of the work at its physical size, panned with a thumb; bank card calibration, label `APPROXIMATE SIZE` until calibrated. "View in your room": the cutout on a 3 m wall study at correct scale beside a 178 cm figure, choice of three neutral wall tones, label `ROOM STUDY`. Personal photo upload is deferred (R10).
- Done when: on a calibrated phone a 10 cm detail measures 10 cm with a ruler (plus or minus 3 mm); the room study uses only valid sizes.

**3.4 Dusk.** One dial **Day · Dusk · Night** scrubbing between a matched day frame, dark frame and lit clip. Only for works on Adrian's light list (R11).
- Done when: hidden for every work not on the list; the clip is played at native size, never enlarged.

**3.5 Depth study from one photograph (fallback for Layers).** For works without a dissection, a shallow parallax from a depth map made offline (`scripts/v2/depth.ts`, run on Creation), labelled `STUDY FROM THE PHOTOGRAPH`. Optional; ship only if it looks honest.

---

## Phase 4 · The spaces

Each space is built on 2.4 with placeholder art first. Order is by how much it moves the site toward "a massive design studio made this". Names and layouts come from the design book section 3 and the framework from last night.

| # | Space | Path (existing unless noted) | Key build | Needs | Done when |
|---|---|---|---|---|---|
| 4.1 | The Sixty-Four (Universal Language) | `/creations/multidimensional-art/universal-language` | 8 by 8 field, lamp crosses the field, chosen work comes forward with its number; "By family" regroups by shared trigrams with hairlines | 3.2 lamp (ember only), kinship data | No "oracle" anywhere; mandalacodes line at the foot; phone 4 by 16 in normal scroll |
| 4.2 | The Gallery Hall (walk in, BD9) | `/v2/hall` (new) | CSS 3D corridor, works hung at true relative size on both walls, scroll walks you forward, tap a work to step up to it | 0.7, 1.1 sizes | Works on phone without nausea; reduced motion gives a flat list |
| 4.3 | The Engraving Cabinet (Light Codes) | Light Codes path | Bone ground, three drawers (Frequency Foundations · Embodied Vibrations · Resonant Formations), lamp makes the line stand up | 3.2 raking ring | No ember, no glow word anywhere (test) |
| 4.4 | The Round Room (Mandala) | Mandala path | Scroll moves toward the painted centre, title on a circle path, strip of 42 rounds | story slot shared across series | One mandala talk appears on every mandala |
| 4.5 | The Nave (Signature Pieces) | Signature path | One work per screen beside the 178 cm figure, then full height | dimensions for three works | Collected works say "In a private collection" |
| 4.6 | After Dark (Light) | Illuminated path | Total black, work lights the type, Dusk dial, Basic Illumination and Curated Light words, projection section | 3.4, light list | Shows only listed works; Light Codes never appear |
| 4.7 | Line to Light (the making) | `/v2/making` (new) | Five stations Drawn · Cut · Painted · Assembled · Lit, same work held in place, dissection embedded at Assembled | 3.1 | Placeholder walk works end to end |
| 4.8 | The Bench (studio journal) | `/v2/bench` (new) | Dated entries, Watch · Listen · Read filters, vertical film with captions | 1.4 | One entry with a placeholder film plays with captions |
| 4.9 | The Table (Lotus Stands, tea) | objects path | Top down still life at actual size, Teajia exit | 3.3 | Actual size default on phone |
| 4.10 | Worn (jewelry) | jewelry path | Split frames, rule in millimetres, reference carried to inquiry | 1.6 | Reference id appears in the inquiry |
| 4.11 | Walk In (installations) | gated path | Panorama with a moving dot on a plan drawing, proposals as line drawings only | one documented space | Stays gated until Adrian's panorama exists |
| 4.12 | The Reading Room | Writings, Poetry | Bone, book measure, outline to solid stanza while spoken, one mini player | existing stories | Narration and poetry never overlap (T03) |
| 4.13 | The Record and Private Viewing | `/works/:id`, `/viewing/:token` | Type and line only; locked collector wording untouched; viewing shows up to three works | locked wording | Collector tests unchanged and passing; noindex on token pages (fixes baseline finding) |

---

## Phase 5 · Commission doors, Held and inquiries

**5.1 Door one, "Work with me" (spaces).** `/commission?door=space`. Shown over an installation. Questions one at a time: the space, its size, ambient light, dates, temporary or permanent. Path shown as five words on a hairline: Conversation · Estimate · Direction · Making · Handover.

**5.2 Door two, "A personal commission".** `/commission?door=personal`. Shown with Adrian at the bench. Opens on "What would you love this piece to hold for you?" alone on the screen; a blank line drawing frame gains strokes as the visitor writes.

**5.3 The Held tray.** Appears only after the first save; travels through every space; becomes the inquiry; shows exactly what will be sent; removable items.

**5.4 Inquiry submit.** Writes 1.6, rechecks availability, sends Adrian the email, shows the visitor what was sent and the reply expectation only once Adrian has confirmed one.

- Needs: 1.6 to 1.8, 2.1.
- Done when: T08 passes; nothing is sent without the review step; both doors work without an account; a commission never creates a hold.

---

## Phase 6 · Atlas, the gold globe

**6.1 Globe.** `components/v2/atlas/Globe.tsx`, three.js lazy loaded. Gold between brass and warm bronze, a hairline graticule and coastlines (Natural Earth 1:110m, about 100 KB as TopoJSON), one light per real placed work from `/api/atlas`, symbolic ember at the Bali studio. Drag to turn, no auto spin after first interaction, static SVG fallback.
- Done when: never loads before the visitor reaches it; 60 fps on a mid range phone; a light never means stock (test: Available mode does not change globe lights).

**6.2 Wall and Index views.** Wall at gallery distance, one work and the edges of its neighbours; Index as a plain accessible list. Switch **Wall · Globe · Index** plus a separate **Available** toggle.
- Done when: T06 and T07 pass; selection survives switching views; withdrawn placements disappear on the next request.

**6.3 Every page ends at the globe.** A small drawn globe at the foot of each space linking to the Atlas with that space's works selected.

**6.4 mandalacodes bridge.** Keep `/atlas` on mandalacodes working; v2 reads the same public projection. Point a mandalacodes preview at the v2 address with `ATLAS_CANONICAL_URL` for testing only.

---

## Phase 7 · Studio screens for Adrian

All under `/admin` with the existing admin session. Designed for a phone, one task per screen, each under a minute.

| # | Screen | What it does | Writes |
|---|---|---|---|
| 7.1 | Stock (exists from #180) | Add or change a count a few at a time | `physical_originals` |
| 7.2 | Inquiries inbox | Read, mark replied, see the exact work, size, light and held items | `inquiries` |
| 7.3 | Media for a work | Upload to R2, choose the kind (cutout, edge, preset light, raking frame, scale, room), set the label, see what is missing | D1 overlay `work_media` (migration 055), merged over `data/v2/workMedia.ts` |
| 7.4 | Story slots | Attach a film, voice or text to works or a series, publish or unpublish | D1 `story_slots` |
| 7.5 | Approvals | Approve display drawings and dissections against the photograph | sets `approvedByAdrian` |
| 7.6 | Light list | Tick which works have built-in light and which mode | feeds After Dark and Dusk |
| 7.7 | Bench entry | Post a dated entry with one film, voice note or photo and a few lines | `bench_entries` |
| 7.8 | What is missing | One page: for every work, which assets exist and which would unlock a feature | read only |

- Done when: Adrian can do each task on his phone in under a minute in a rehearsal; every write is logged with who and when.

---

## Phase 8 · Speed, accessibility, sharing, tests, deploy

**8.1 Media delivery.** Extend the media Worker sizes for v2: AVIF and WebP at 480, 960, 1600 and 2400 wide; cutouts keep alpha; frame sequences served as single sprite sheets or numbered frames with long cache. Video from R2 as MP4 (H.264, 720p and 1080p) with `preload="none"` and a poster.

**8.2 Performance budgets.** First screen under 600 KB, LCP at most 2.5 s, INP at most 200 ms, CLS at most 0.1 on a throttled phone (T10). three.js, dissection and light shaders load only on intent. Lighthouse CI script `npm run perf:v2` writes results into the evidence log.

**8.3 Accessibility.** axe clean on every v2 route, keyboard reaches every action, every motion has a still and a tap, captions on every film, contrast at or above 4.5:1 (T12).

**8.4 Sharing and SEO.** Prerender meta for every v2 route (`scripts/prerender-meta.ts`), own title, description and share image, UL alt text rule, sitemap entries only for public spaces, noindex on token pages (T11).

**8.5 Test suites.** `npm run test:v2` grows with each item: unit tests for formats (Phase 1), Playwright for screens at 360, 390 and 1440 px, visual snapshots of each space with placeholder art, a reduced motion run, a "no cut files in dist" check.

**8.6 Preview deploy and rehearsal.** Once 0.3 is done, every `v2` merge deploys behind Access. Rehearse with a buyer, an earlier caretaker, a patron and a designer using only the link (B6). Record the first confusion each time.

**8.7 Cutover readiness (not cutover).** Route parity against the B0 matrix, QR redirects, old article links. Cutover itself is Adrian's call and is not in this backlog.

---

## Assets only Adrian can make

Ordered by what each unlocks. Every format below is what the site expects; Claude handles converting, resizing and labelling. Placeholders cover all of these until they exist, so none blocks building.

| # | Asset | Unlocks | Format to hand over | Notes |
|---|---|---|---|---|
| A1 | **Vector files for the dissection**, first piece | Real pull apart and reassemble (3.1) | One file per layer, or one file with one named group per layer. SVG, AI, PDF or DXF. Millimetres. A short note: layer order back to front, board thickness, spacers, material and finish per layer | Stays private on Creation, never pushed to GitHub. Start with one Signature Piece or Doorways Of The Unknown |
| A2 | **Approve display drawings** | First Line on the opening and work pages | Claude traces from the vectors or photograph; Adrian taps approve | A trace for the screen, never the cut file |
| A3 | **Four light photographs** of 3 works | Light switcher (3.2) | Locked camera on a tripod, same framing: morning window, low raking lamp, warm evening lamp, gallery spot. JPG or HEIC, full resolution | Phone is fine. Camera must not move between shots |
| A4 | **Raking ring**, 12 frames | The lamp, the Engraving Cabinet | Locked camera, one lamp moved round the work like a clock, 12 shots. Three Light Codes plates and one Universal Language work | Black cloth behind |
| A5 | **Edge photographs** of 5 works | Strata on the opening, every work page | Three quarter and edge-on macros showing the layers. Black cloth, one lamp upper left | Start with the opening work |
| A6 | **One film of Adrian speaking** | Opening second screen, story slot, the Bench | 60 to 120 s, vertical or horizontal, phone or DJI, quiet room, close audio. MP4 or MOV as shot | Imperfect is fine. Claude makes captions and transcript for Adrian to check |
| A7 | **Voice notes** for story pieces | Story slot (voice) | Phone voice memo, m4a, one per piece or one per series (mandalas share one) | Claude transcribes |
| A8 | **Short written lines** | Line to Light, commission doors | One sentence each for Drawn, Cut, Painted, Assembled, Lit; optional answers to the six questions in production section 5 | Plain text in a message is enough |
| A9 | **Five stations** of one Signature Piece | Line to Light, Tier 2 dissection check | Same camera position: drawing, cut sheet, painted layers, assembly, lit | Same shoot verifies the cut stack |
| A10 | **Human scale photograph** | The Nave, true size | Adrian beside one 90 cm work on a plain wall, full figure, plus his height | Real measurement |
| A11 | **Light list and dusk pairs** | After Dark, Dusk | List of works with built-in light and mode; for two works a day frame, a dark frame and a 10 s vertical clip, locked camera | Light Codes are not on it |
| A12 | **Facts** | The Nave, rule, room view | Dimensions for Communion, Metamorphosis and We Rise; depth in mm for any work getting a dissection | Message is enough |
| A13 | **Stock counts** | Available everywhere | In the Stock screen, a few at a time | Already possible once #180 is in v2 |
| A14 | **One commission story** with the client's consent | Commission doors | The request, the first drawing, the finished piece, the client's yes | |
| A15 | **The Table and Worn** | The Table, Worn | Top down still life of six Lotus Stands in use, one 6 s clip of a hand placing an object; each ring and pendant on a body | Morning window light |
| A16 | **One installation** | Walk In | Wide photograph or phone panorama, plus venue, date, role and credits | Space stays gated until this exists |
| A17 | **Optional: a 3D scan** of one piece | Tier 3 dissection, room view side profile | Phone scan app export as GLB or USDZ | Only if Adrian wants rotation; not needed for anything else |

Cut outs of the mandala and Lotus Stand photographs from white are Claude's job, with Adrian approving a sample.

## Morning list (only what truly needs Adrian)

1. **Cloudflare token.** Add `CLOUDFLARE_API_TOKEN` (Pages and D1 edit) to the project's cloud environment and allow `api.cloudflare.com`, so Claude can create the preview database and the v2 preview address (0.3). Everything else builds without it.
2. **Which piece gets the first dissection**, and when its vector files can go into the private folder on Creation (A1). Default until he says: Doorways Of The Unknown.

Everything else in this file has a default and goes ahead.
