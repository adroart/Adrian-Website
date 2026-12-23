---
layer: plan
status: living
date: 2026-12-16
owner: Adrian
sites: art
supersedes: none
superseded_by: none
---

# Structure · the technical skeleton

[Framework](README.md) · [Pages](spaces.md) · [Features](features.md) · [Version 2 setup](../v2.md) · [Next step notes](../v2-next.md)

For whoever builds it. Stack unchanged: Vite, React 18, TypeScript, Tailwind 4, React Router 7, Cloudflare Pages Functions, D1, R2. Built on the `v2` branch behind `LAUNCH_FLAGS.artExperience`. The live site does not change until launch.

## What happens to PR 180

PR 180 built the first slice (stock record, a work page, a grid, an opening). The direction moved on. Its plumbing stays and its screens go.

| Keep | Drop |
|---|---|
| `migrations/053_physical_originals.sql`, the stock record | `components/v2/Opening.tsx` |
| `functions/api/originals.js`, `functions/api/admin/originals.js` and the studio stock screen | `components/v2/WorkPage.tsx` |
| `utils/originals.ts` with `availabilityFor` and the status wording | The `/collection` route, which becomes a redirect to `/creations` |
| `utils/inquiryLink.ts` and the inquiry URL form `?piece=UL-102&size=90+cm&mode=purchase` | `components/v2/CollectionGrid.tsx` as a page. Its filter and URL logic moves into `collection/SeeAllGrid.tsx` |
| `components/v2/workDisplay.ts` (titles, sizes, alt text helpers) | |
| `tests/physical-originals.test.ts`, `tests/art-experience-fixtures.test.ts`, `tests/art-experience.v2.ts`, `playwright.v2.config.ts`, `npm run test:v2` | |
| `LAUNCH_FLAGS.artExperience` exactly as written | |

The v2 tests that looked at the dropped screens are rewritten against the new ones in the same change that drops them. The stock and inquiry tests stay as they are.

## Feature flag

One flag, unchanged: `LAUNCH_FLAGS.artExperience` in `launchFlags.ts`. It is on for hosts starting with `v2.` and for builds with `VITE_ART_EXPERIENCE=1`, and off on the live site.

- Every new route and every swapped route reads this one flag. No second flag is added.
- Per piece features are switched by data, not flags: a piece with no layer set has no Take-apart. The same holds for every control on the site: a view, a light, a hall, a room type or a stage is rendered only when its content exists in the data.
- The v2 preview shows placeholders for missing content. That is decided by the same host check, in one helper `isPreview()`, never by a new flag.
- `shopEnabled`, `livingLegacy` and every other flag stay as they are. Nothing here needs them changed.

## Type decision (Phase 1, 15 December 2026)

Headings in the v2 rooms are thin, widely spaced capitals (Adrian's pick 7). The face is **Jost, weight 300**, self-hosted from `@fontsource/jost` and imported in `index.tsx` beside the other three faces, so nothing is fetched from Google. Weight 300 rather than the 200 first proposed, because 200 thins out on dark ground at phone sizes. It does not add a fourth role: inside `.v2` the display role `--font-display` resolves to Jost (see `src/master.css`, Version 2), and body (Lora) and label (Karla) are unchanged. The class `.v2-caps` sets weight 300, uppercase, 0.2em tracking and 1.15 line height; `.v2-title` (page titles, clamp 30 to 50 px, warm ivory) and `.v2-heading` (section titles, clamp 22 to 30 px) follow the board Adrian chose on 16 December 2026. Outside `.v2` the display role is still Cormorant Garamond, so the live site is unchanged.

## Routes

Static routes stay ahead of `:id` routes in `App.tsx`. With the flag off, every line behaves as it does today.

| Route | With the flag on | Today |
|---|---|---|
| `/` | `v2/opening/OpeningPage` | `Hero` + `Home` |
| `/creations` | All works. `v2/collection/CollectionPage` (`?view=wander` or `all`, filters in the URL). The old `?view=archive&available=1` and `?category=` still work and map to See all | `Creations` |
| `/collection` | Redirect to `/creations` | Redirect to `/creations` |
| `/creations/multidimensional-art` | `v2/series/SeriesIndex` | `MultidimensionalArt` |
| `/creations/multidimensional-art/:subcategory` | `v2/series/SeriesPage`, which picks the Universal Language, Mandala, Signature Pieces or Light Codes page | `SubcategoryPage` |
| `/creations/illuminated-works` | Unchanged. Gains one link to the Dark Room when it exists | `IlluminatedWorks` |
| `/creations/:id` | `v2/piece/PiecePage` (`?size`, `?show`, `?view`, `?light`) | `PiecePage` |
| `/room/:id` | `v2/room/RoomPage` · new | none |
| `/gallery`, `/gallery/built`, `/gallery/:hall` | Spaces. `v2/hall/HallPage` · new. `:hall` is `cabinet`, `hall`, `nave` or `dark-room`, and `/gallery` opens on `hall`. `/gallery/built` is a static route ahead of `:hall` and redirects to `/gallery` until a built space is documented | none |
| `/making`, `/making/:entry` | Coming into form. `v2/making/MakingPage`, `MakingEntry` · new | none |
| `/atlas` | `v2/atlas/AtlasPage`, unless `livingLegacy` already routes it to the collector field page, which keeps priority until the two are joined | `AtlasPage` |
| `/commission`, `/commission/spaces`, `/commission/personal` | The two doors, For your space, A piece for you. `v2/commission/*` · new | none |
| `/inquire` | `Inquire`, restyled, same URL form | `Inquire` |
| `/writings`, `/poetry` and their slugs | Journal. Same components inside the v2 reading styles. Every essay and poem keeps its address, with no redirect and no slug change | same |
| `/about` | `v2/about/AboutPage` using the existing text | `About` |
| `/works/:id`, `/qr`, `/viewing/:token`, `/invoice/:token`, `/account/*`, `/collector`, `/admin/*`, `/oracle`, `/welcome`, old oracle redirects | **Not touched** | same |

`functions/qr/[number].js` and `public/_redirects` are not edited by any part of this work.

**The woven Atlas (proposed 16 December, [atlas-woven.md](atlas-woven.md)).** No route is added or moved. `/creations` and `/atlas` become one page in two addresses, with the switch WANDER · SEE ALL · GLOBE. `/creations?view=globe` is read as `/atlas`. `/atlas` gains `?work=`, `?series=` and `?city=` (curated ids only), the piece page gains the anchor `#atlas`, and `/writings` gains `?about=atlas`. New files: `piece/InTheAtlas.tsx`, `foundation/Thread.tsx`, `atlas/whereItLives.ts`. The companion card link is the existing `companionCardUrl` in `utils/universalLanguage.ts`. The public pages read only `/api/atlas`, and never the `placedBy` field of that feed.

New routes need: a prerendered head (title, description, share image) in the existing prerender step, a sitemap entry, and normal indexing. The SEO rules in `CLAUDE.md` hold: the banned two word phrase never appears, "oracle" never appears on art series pages, Universal Language descriptions mention the companion deck at mandalacodes.com. The banned words test covers the new pages. Note that "Hall", "Nave", "Cabinet" and "Room" are safe names. Nothing is called "Wall".

Renames after the Mac plan changed labels only. No built URL moved. The query values of `?light` changed to `day`, `evening`, `lit`, and the old values `morning`, `raking` and `gallery` are read as `day`.

## Folder layout

```
components/v2/
  foundation/        tokens.css, Stage, WorkImage, TextSwitch, MeasuredRule,
                     StatusLine, HonestLabel, Passage, useCapability, isPreview,
                     Placeholder (preview only)
  three/             Canvas3D (the lazy root, the only file that imports three),
                     loaders, lights
  player/            OnePlayer, MiniPlayer bridge
  opening/           OpeningPage, FirstLine, Parting
  collection/        CollectionPage, WanderCanvas, SeeAllGrid, filters
  series/            SeriesIndex, SeriesPage, UniversalLanguage, Mandala,
                     SignaturePieces, LightCodes, Drawer
  piece/             PiecePage, WorkLayer, StoryLayer, DetailsLayer,
                     dissection/ (the take-apart: Dissection, layer planes, stills, LayerList),
                     light/ (LightStudy, Lamp), Views,
                     TrueSize
  room/              RoomPage, RoomView
  hall/              HallPage (Spaces), HallScene, HallStrip (fallback), HallPlan, BuiltSpaces
  making/            MakingPage, Stations, MakingEntry
  atlas/             AtlasPage, GlobeScene, GlobeFoot, PlacementSheet, CityList
  commission/        DoorsPage, SpacesDoor, PersonalDoor, Conversation
  about/             AboutPage
  held/              HeldTray, useHeld
  workDisplay.ts     (kept from PR 180)

data/v2/
  experience.ts      per work: layers, light set, close-ups, story, physical facts
  stories.ts         films, voice recordings and texts, each with its scope
  hang.ts            x, y of every work on the Wander canvas
  halls.ts           the four halls (cabinet, hall, nave, dark-room), the works and
                     wall positions of each, and the documented built spaces
  rooms.ts           the wall photographs, their room type and their measured mark
  making.ts          the five stages and the bench entries
  drawings/          one display drawing SVG per work, <id>.svg
  globe/             coastlines TopoJSON, Adrian's public venue list

scripts/v2/
  build-layer-pictures  runs on Adrian's machine: private vector files in,
                     softened layer pictures and five stills out
  build-light-set    align, colour, crop, cut out
  build-hang         lays out the Wander canvas with the spacing rule
  check-experience   fails the build on a broken or half filled record

tests/                v2 unit tests beside the existing ones
```

Private source files (layer vector files, RAW photographs) never enter this repo or the public bucket. They live in Adrian's private storage, and `build-layer-pictures` runs on a machine that has them. What it writes out is raster only.

## Data model additions

The catalogue in `data/mockData.ts` and `types.ts` is not reshaped. Version 2 adds one record per work in `data/v2/experience.ts`, keyed by the catalogue id. A work with no record is a normal photo-only piece.

```ts
// data/v2/experience.ts
export interface WorkExperience {
  workId: string;                    // catalogue id, e.g. 'UL-102'

  physical?: {                       // measured facts, per size label
    [size: string]: {
      widthCm: number;
      heightCm: number;
      depthCm?: number;              // the real thickness of the stack
      weightKg?: number;
      hanging?: string;              // e.g. 'French cleat, included'
    };
  };

  drawing?: string;                  // data/v2/drawings/<id>.svg, the display drawing,
                                     // traced loosely from the photograph, never from a cut file

  layers?: {
    size: string;                    // which size the layer pictures were made from
    stills: {                        // the five moments, for reduced motion and weak phones
      together: string; separating: string; open: string; forward: string; back: string;
    };
    stack: Array<{
      n: number;                     // 1 = back panel, counting toward the viewer
      image: string;                 // softened layer picture, raster only, under /media/image/
      name: string;                  // Adrian's name for the layer
      material: string;
      thicknessMm: number;
      gapMm?: number;                // air or spacer before the next layer
      finish?: string;
      note?: string;                 // one sentence in Adrian's voice
    }>;                              // captions read "3 of 8" from n and stack.length
    approvedBy: 'Adrian';
    approvedOn: string;              // ISO date. No date, no public Take-apart
  };

  views?: {                          // each word of the view row shows only when its key is set
    side?: string;                   // Front is light.moods.day
    scale?: string;                  // the piece beside Adrian
    back?: string;
    inUse?: string;                  // objects
    worn?: string;                   // talismans and jewelry
  };

  light?: {
    size: string;
    moods: { day: string; evening?: string; lit?: string };  // lit = its own light on, in the dark
    ring?: Array<{ clock: string; src: string }>; // 8 raking frames, optional
    surfaceMap?: string;             // later: continuous lamp for engraved plates
  };

  closeups?: Array<{                 // the strip under the Close view
    kind: 'grain' | 'detail' | 'signature';
    src: string;
    line: string;                    // one short caption
  }>;

  storyIds?: string[];               // own story first, then the series story
  roomDefaultSize?: string;          // which size hangs first in the room view
  cutout?: string;                   // transparent cut-out, from the Day frame
}
```

```ts
// data/v2/stories.ts
export interface Story {
  id: string;
  kind: 'film' | 'voice' | 'text';
  scope: { works?: string[]; series?: string };  // a series story serves every piece in it
  title: string;
  src?: string;                      // film or audio key under /media/
  poster?: string;
  durationSec?: number;              // the real duration, shown before the tap
  captions?: string;                 // WebVTT
  transcript?: string;               // markdown
  writingSlug?: string;              // for kind 'text', an existing essay or poem
  recordedOn?: string;
}
```

Other additions:

- **Series story lookup.** A piece's story slot is its own `storyIds`, then any story whose `scope.series` matches. The existing `relatedStorySlug` on an artwork is read as a text story, so nothing already linked is lost.
- **Layer count.** `pricingFactors.layerCount` already exists in `types.ts`. When a layer stack is added, the check script confirms the two agree.
- **Physical originals.** Already in D1 from migration 053. Unchanged.
- **Placements for the globe.** Not a catalogue field, and never a static file. They come from the registry through `/api/atlas`, which only returns a city for pieces whose caretaker turned placement on. The globe reads that projection. The only static source is `data/v2/globe/venues.ts`: works Adrian himself placed in public venues, each with venue, city, date and his confirmation, drawn as a separately labelled kind of light, and the single studio ember.
- **Inquiry.** `/api/inquire` gains an optional `door` (`spaces` or `personal`), `show` and `light`, so the studio email says what the visitor was looking at. Storing inquiries in D1 is the existing plan item B5 and is not changed here.

`data/v2/halls.ts` gives each hall its id (`cabinet`, `hall`, `nave`, `dark-room`), its works and their wall positions, and a list `builtSpaces` (venue, city, date, role, photographs) that is empty today. `data/v2/rooms.ts` gives each wall its room type, its day and evening photographs, and its measured mark (two pixel points and the real distance between them).

`check-experience` fails the build when: a layer set has no approval date, a layer carries a vector path or its picture key is not a raster image, a light set has a ring that is not eight frames, a media key does not exist in R2, a layer stack disagrees with `layerCount`, a wall has no measured mark, a Dark Room work has no `lit` photograph, or a story has speech and no captions.

## Where media lives

Everything is in the R2 bucket `adrian-website-media`, served by the media Worker at `/media/*`, as described in `docs/MEDIA-DELIVERY.md`. The Worker resizes only keys under `image/`. Every other key is streamed as it is, which is what the hall set, film and audio need. No layer outline, vector file or mesh of a work is ever uploaded.

| Kind | R2 key | Served as |
|---|---|---|
| Lights, views and close-ups | `image/work/<id>/<size>/light-day`, `light-evening`, `light-lit`, `ring-0430`, `view-side`, `view-scale`, `view-back`, `close-grain` | `/media/image/...?w=1600`, through `utils/media.ts` |
| Cut-outs | `image/work/<id>/<size>/cutout` (PNG source with transparency) | `/media/image/...?w=...&format=webp` |
| Room photographs | `image/room/<room-id>-day`, `-evening` | same |
| Layer pictures (softened, raster) | `image/work/<id>/<size>/layer-01` and up, `still-together`, `still-separating`, `still-open`, `still-forward`, `still-back` | `/media/image/...?w=900` |
| Hall set | `model/hall/<hall-id>-v1.glb` for `cabinet`, `hall`, `nave`, `dark-room` | `/media/model/...` |
| Film | `film/<story-id>/720.mp4`, `poster` under `image/film/<story-id>` | `/media/film/...` |
| Voice | `audio/<story-id>.m4a` | `/media/audio/...` |
| Captions | `text/<story-id>.vtt` | `/media/text/...` |

Three things to settle before the first upload, each a small change to the Worker, deployed by hand as the doc says:

1. **Sizes.** The Worker only resizes to widths in its `SIZES` list. Add 900, 1600 and 2400 if they are missing.
2. **Range requests.** Phones need byte range support to play and scrub MP4. Confirm the Worker passes `Range` to R2 for non-image keys. If it does not, add it before any film ships.
3. **Cache.** Responses are cached for a year, so a changed file needs a new name. Hence the `-v1` in the hall set names. Never overwrite a key.

Previews are not on the zone route, so the existing redirect in `functions/media/[[path]].js` already sends `/media/*` to the Worker. The hall set and film follow the same path with no change.

## The three phases

### Phase 1 · the skeleton, with placeholders

Goal: every space exists, links to its neighbours, and can be walked on a phone, using only content that exists today. Adrian can say yes or no to the structure before any shoot.

- Foundations F1 to F8 and F10.
- Opening with First Line (photograph rising from dark until a drawing exists), without the parting.
- All works with See all complete, and Wander in a first version using the existing photographs.
- Piece page with all three layers. Layer one shows the photograph, the rule and the size. The Take-apart, Views and Light slots show preview placeholders naming their creation list numbers. Story slot wired to existing writings through `relatedStorySlug`.
- Commission doors with the conversation, sending through the existing inquiry.
- Atlas with the still globe and the city list from `/api/atlas`. Globe foot on every page.
- Coming into form, the Hall and In your room as real routes with their layout and placeholders.
- Journal and About restyled around their existing content.
- `data/v2/experience.ts` with the five hero pieces entered, facts only.
- Tests: the v2 suite at 360, 390 and 1440 px, contrast, banned words, honest labels, keyboard, reduced motion.

Exit: Adrian walks it on his phone. Nothing in it claims content that does not exist.

**Phase 1 status, 15 December 2026 (PR 180).** Built behind the flag: the shell and Globe foot, Opening, All works (Wander and See all), the piece page with its three layers, the Take-apart and Light placeholders, In your room, the Hall (strip version), Coming into form, Atlas, the two commission doors with their conversations, About, and `data/v2/experience.ts`. Not yet: the series pages keep today's pages; `/inquire`, the Journal and the prerender, sitemap and share image entries for the new routes wait for launch, because the new routes do not exist on the live site; True size, Held, the One player and Passage are phase 2. Placeholders show only on the v2 preview (`isPreview()`). Tests: `tests/v2-framework.test.ts` and `tests/art-experience.v2.ts`.

**Label pass after the Mac plan.** The built pages still carry the earlier labels (Gallery, Making, Stories, Work with me, Morning and so on). The list of label changes is in [README.md](README.md) under Changes after the Mac plan. It is one small change with no URL moves, and it comes before any Phase 2 work.

### Phase 2 · the signature features, on the hero pieces

Goal: three to five pieces that feel finished, and every signature feature proven on at least one of them.

In this order, each as its own change:

1. Views and Light on Doorways Of The Unknown, the day its photographs arrive (the evening with one piece on the creation list). Then Bodi, which opens the Light Codes page with its raking ring.
2. Story slot with the first film or voice, and the Journal front door with Read, Watch, Listen.
3. In your room with the first real walls, and True size.
4. Wander with real cut-outs and the final hang.
0. Before the rest, and needing nothing from Adrian: the woven Atlas steps AW1 to AW5 in [atlas-woven.md](atlas-woven.md) (menu and third switch word, `whereItLives`, the In the Atlas band, the thread, the companion card link).
5. 3D runtime, then the live globe. The globe carries every work: placed and venue lights on the surface, the studio ember, and the ring of all other works (AW6, AW7). Then the passage between Wander and Globe (AW8).
6. Coming into form with its stages.
7. Held.
8. The halls: the Hall first, then Cabinet and Nave, then the Dark Room when the light works are photographed off and on.
9. The Take-apart with real layer pictures, then the parting on the Opening. This step starts only when Adrian sends his vector files and sheet thicknesses. Until then the placeholder stands and no more is built on it than the arrow keys, the "3 of 8" captions and the five stills.

Exit: the phone rehearsal in the build plan (T tests in [evidence](../evidence.md)), a frame rate and weight report per feature, Adrian's approval of each take-apart and each light set.

### Phase 3 · content fill

Goal: grow from five pieces to the catalogue, with no new code per piece.

- The three lights and the five views become part of photographing every new piece.
- Take-aparts in batches of eight Universal Language pieces, as Adrian sends files.
- Series stories recorded once and shared by every piece in the series.
- "Place it on your wall" in the phone camera, from the cut-outs.
- The surface map upgrade for the Light Codes lamp.
- Built spaces, when the first one is documented.
- In use and Worn views, as objects and worn pieces are photographed.
- Launch: replace the flag expression with `true` on `main`. Rollback is reverting that one line.

## Tests that guard the framework

| Guard | Fails when |
|---|---|
| Honest label | A take-apart, hall or room part renders without one of the three labels (Photograph, Render, Modelled room) |
| Content first | A control (view, light, hall, room type, stage, filter word, Built spaces link) renders with no content behind it |
| Addresses | Any existing `/writings/:slug` or `/poetry/:slug` stops answering at its present address |
| Availability | Any page says "available" for a work with no counted original |
| Spacing | Two works on the Wander canvas sit closer than 1.5 times the larger width |
| Banned words | The banned two word phrase from `CLAUDE.md` anywhere, "oracle" on art series pages, an em or en dash in visible copy |
| Collector isolation | Any v2 furniture (menu, tray, globe foot) renders on `/works/:id`, `/viewing/:token` or `/account/*`, or any string in `components/collector/copy.ts` changes |
| First load | Any page pulls the 3D chunk before intent, or exceeds 600 KB on the first screen |
| Fallback | With WebGL blocked, any page shows an error or an empty stage |
| Atlas privacy | A version 2 page reads `placedBy`, shows a caretaker's name, words, price paid or address, bakes a placement into a still or a prerendered page, or renders the thread, menu or foot on a collector page |
| Private files | A layer vector file, a mesh of a work or a RAW file is present in the repo or referenced by a public key, or a real layer reaches the browser as a path |
