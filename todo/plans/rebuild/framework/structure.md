# Structure · the technical skeleton

[Framework](README.md) · [Spaces](spaces.md) · [Features](features.md) · [Version 2 setup](../v2.md) · [Next step notes](../v2-next.md)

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
- Per piece features are switched by data, not flags: a piece with no layer set has no Dissection.
- The v2 preview shows placeholders for missing content. That is decided by the same host check, in one helper `isPreview()`, never by a new flag.
- `shopEnabled`, `livingLegacy` and every other flag stay as they are. Nothing here needs them changed.

## Type decision (Phase 1, 15 December 2026)

Headings in the v2 rooms are thin, widely spaced capitals (Adrian's pick 7). The face is **Jost, weight 300**, self-hosted from `@fontsource/jost` and imported in `index.tsx` beside the other three faces, so nothing is fetched from Google. Weight 300 rather than the 200 first proposed, because 200 thins out on dark ground at phone sizes. It does not add a fourth role: inside `.v2` the display role `--font-display` resolves to Jost (see `src/master.css`, Version 2), and body (Lora) and label (Karla) are unchanged. The class `.v2-caps` sets weight 300, uppercase and 0.24em tracking. Outside `.v2` the display role is still Cormorant Garamond, so the live site is unchanged.

## Routes

Static routes stay ahead of `:id` routes in `App.tsx`. With the flag off, every line behaves as it does today.

| Route | With the flag on | Today |
|---|---|---|
| `/` | `v2/opening/OpeningPage` | `Hero` + `Home` |
| `/creations` | `v2/collection/CollectionPage` (`?view=wander` or `all`, filters in the URL). The old `?view=archive&available=1` and `?category=` still work and map to See all | `Creations` |
| `/collection` | Redirect to `/creations` | Redirect to `/creations` |
| `/creations/multidimensional-art` | `v2/series/SeriesIndex` | `MultidimensionalArt` |
| `/creations/multidimensional-art/:subcategory` | `v2/series/SeriesRoom`, which picks The Sixty-Four, The Round Room, The Nave or `v2/cabinet/CabinetPage` | `SubcategoryPage` |
| `/creations/illuminated-works` | Unchanged for now | `IlluminatedWorks` |
| `/creations/:id` | `v2/piece/PiecePage` (`?size`, `?show`, `?light`) | `PiecePage` |
| `/room/:id` | `v2/room/RoomPage` · new | none |
| `/gallery`, `/gallery/:hall` | `v2/hall/HallPage` · new | none |
| `/making`, `/making/:entry` | `v2/making/MakingPage`, `MakingEntry` · new | none |
| `/atlas` | `v2/atlas/AtlasPage`, unless `livingLegacy` already routes it to the collector field page, which keeps priority until the two are joined | `AtlasPage` |
| `/commission`, `/commission/spaces`, `/commission/personal` | `v2/commission/*` · new | none |
| `/inquire` | `Inquire`, restyled, same URL form | `Inquire` |
| `/writings`, `/poetry` and their slugs | Same components inside the v2 reading styles | same |
| `/about` | `v2/about/AboutPage` using the existing text | `About` |
| `/works/:id`, `/qr`, `/viewing/:token`, `/invoice/:token`, `/account/*`, `/collector`, `/admin/*`, `/oracle`, `/welcome`, old oracle redirects | **Not touched** | same |

`functions/qr/[number].js` and `public/_redirects` are not edited by any part of this work.

New routes need: a prerendered head (title, description, share image) in the existing prerender step, a sitemap entry, and normal indexing. The SEO rules in `CLAUDE.md` hold: the banned two word phrase never appears, "oracle" never appears on art series pages, Universal Language descriptions mention the companion deck at mandalacodes.com. The banned words test covers the new pages. Note that "Hall" and "Room" are safe names. Nothing is called "Wall".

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
  series/            SeriesIndex, SeriesRoom, SixtyFour, RoundRoom, Nave
  cabinet/           CabinetPage, Drawer
  piece/             PiecePage, WorkLayer, StoryLayer, DetailsLayer,
                     dissection/ (Dissection, DissectionScene, DissectionFrames, LayerList),
                     light/ (LightStudy, Lamp, Closeups),
                     TrueSize
  room/              RoomPage, RoomView
  hall/              HallPage, HallScene, HallStrip (fallback), HallPlan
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
  halls.ts           the works and wall positions of each hall
  rooms.ts           the room photographs and their measured widths
  making.ts          the five stations and the journal entries
  drawings/          one display drawing SVG per work, <id>.svg
  globe/             coastlines TopoJSON, Adrian's public venue list

scripts/v2/
  build-layer-model  Blender, private layer files in, GLB and frames out
  build-light-set    align, colour, crop, cut out
  build-hang         lays out the Wander canvas with the spacing rule
  check-experience   fails the build on a broken or half filled record

tests/                v2 unit tests beside the existing ones
```

Private source files (layer SVGs, RAW photographs, Blender scenes) never enter this repo or the public bucket. They live in Adrian's private storage, and `build-layer-model` runs on a machine that has them.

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

  drawing?: string;                  // data/v2/drawings/<id>.svg, the display drawing

  layers?: {
    size: string;                    // which size the model was built from
    model?: { phone: string; desktop: string };   // GLB keys under /media/model/
    frames?: { base: string; count: number };     // pre-rendered sequence
    stills: { drawing: string; parted: string };  // Still tier
    shipMesh: boolean;               // false = frames only, no mesh in the browser
    stack: Array<{
      n: number;                     // 1 = back panel, counting toward the viewer
      name: string;                  // Adrian's name for the layer
      material: string;
      thicknessMm: number;
      gapMm?: number;                // air or spacer before the next layer
      finish?: string;
      note?: string;                 // one sentence in Adrian's voice
    }>;
    approvedBy: 'Adrian';
    approvedOn: string;              // ISO date. No date, no public Dissection
  };

  light?: {
    size: string;
    moods: { gallery: string; morning?: string; evening?: string };
    ring?: Array<{ clock: string; src: string }>; // 8 frames. '10:30' is Raking
    within?: string;                 // lit from inside, only for works with light
    surfaceMap?: string;             // later: continuous lamp for engraved plates
  };

  closeups?: Array<{
    kind: 'grain' | 'edge' | 'detail' | 'back' | 'signature';
    src: string;
    line: string;                    // one short caption
  }>;

  storyIds?: string[];               // own story first, then the series story
  roomDefaultSize?: string;          // which size hangs first in the room view
  cutout?: string;                   // transparent cut-out, from the Gallery frame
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

`check-experience` fails the build when: a model has no approval date, a light set has a ring that is not eight frames, a media key does not exist in R2, a layer stack disagrees with `layerCount`, or a story has speech and no captions.

## Where media lives

Everything is in the R2 bucket `adrian-website-media`, served by the media Worker at `/media/*`, as described in `docs/MEDIA-DELIVERY.md`. The Worker resizes only keys under `image/`. Every other key is streamed as it is, which is what models, film and audio need.

| Kind | R2 key | Served as |
|---|---|---|
| Light set and close-ups | `image/work/<id>/<size>/light-gallery`, `light-morning`, `light-evening`, `ring-0430`, `close-edge` | `/media/image/...?w=1600`, through `utils/media.ts` |
| Cut-outs | `image/work/<id>/<size>/cutout` (PNG source with transparency) | `/media/image/...?w=...&format=webp` |
| Room photographs | `image/room/<room-id>-day`, `-evening` | same |
| Layer models | `model/<id>/<size>/stack-phone-v1.glb`, `stack-desktop-v1.glb` | `/media/model/...` |
| Pre-rendered frames | `image/work/<id>/<size>/frames/explode-001` to `-048` | `/media/image/...?w=900` |
| Hall model | `model/hall/<hall-id>-v1.glb` | `/media/model/...` |
| Film | `film/<story-id>/720.mp4`, `poster` under `image/film/<story-id>` | `/media/film/...` |
| Voice | `audio/<story-id>.m4a` | `/media/audio/...` |
| Captions | `text/<story-id>.vtt` | `/media/text/...` |

Three things to settle before the first upload, each a small change to the Worker, deployed by hand as the doc says:

1. **Sizes.** The Worker only resizes to widths in its `SIZES` list. Add 900, 1600 and 2400 if they are missing.
2. **Range requests.** Phones need byte range support to play and scrub MP4. Confirm the Worker passes `Range` to R2 for non-image keys. If it does not, add it before any film ships.
3. **Cache.** Responses are cached for a year, so a changed file needs a new name. Hence the `-v1` in model names. Never overwrite a key.

Previews are not on the zone route, so the existing redirect in `functions/media/[[path]].js` already sends `/media/*` to the Worker. Models and film follow the same path with no change.

## The three phases

### Phase 1 · the skeleton, with placeholders

Goal: every space exists, links to its neighbours, and can be walked on a phone, using only content that exists today. Adrian can say yes or no to the structure before any shoot.

- Foundations F1 to F8 and F10.
- Opening with First Line (photograph rising from dark until a drawing exists), without the parting.
- Collection with See all complete, and Wander in a first version using the existing photographs.
- Piece page with all three layers. Layer one shows the photograph, the rule and the size. The Dissection, Light and Close-ups slots show preview placeholders naming their creation list numbers. Story slot wired to existing writings through `relatedStorySlug`.
- Commission doors with the conversation, sending through the existing inquiry.
- Atlas with the still globe and the city list from `/api/atlas`. Globe foot on every page.
- Making, Hall and Room as real routes with their layout and placeholders.
- Reading Room and About restyled around their existing content.
- `data/v2/experience.ts` with the five hero pieces entered, facts only.
- Tests: the v2 suite at 360, 390 and 1440 px, contrast, banned words, honest labels, keyboard, reduced motion.

Exit: Adrian walks it on his phone. Nothing in it claims content that does not exist.

**Phase 1 status, 15 December 2026 (PR 180).** Built behind the flag: the shell and Globe foot, Opening, Collection (Wander and See all), the piece page with its three layers, the Dissection and Light placeholders, Room, Hall (strip version), Making, Atlas, the two commission doors with their conversations, About, and `data/v2/experience.ts`. Not yet: the series rooms (`SeriesIndex`, `SeriesRoom`, the Cabinet) keep today's pages; `/inquire`, the Reading Room and the prerender, sitemap and share image entries for the new routes wait for launch, because the new routes do not exist on the live site; True size, Held, the One player and Passage are phase 2. Placeholders show only on the v2 preview (`isPreview()`). Tests: `tests/v2-framework.test.ts` and `tests/art-experience.v2.ts`.

### Phase 2 · the signature features, on the hero pieces

Goal: three to five pieces that feel finished, and every signature feature proven on at least one of them.

In this order, each as its own change:

1. Light study and Close-ups on Doorways Of The Unknown, the day its light set arrives. Then Bodi, which opens the Engraving Cabinet.
2. Story slot with the first film or voice.
3. 3D runtime, then Dissection on Doorways Of The Unknown, then the parting on the Opening.
4. Wander with real cut-outs and the final hang.
5. The real time globe.
6. Room view and True size.
7. Held.
8. The Hall.
9. The Making with its stations.

Exit: the phone rehearsal in the build plan (T tests in [evidence](../evidence.md)), a frame rate and weight report per feature, Adrian's approval of each model and each light set.

### Phase 3 · content fill

Goal: grow from five pieces to the catalogue, with no new code per piece.

- Light sets and close-ups become part of photographing every new piece.
- Layer models in batches of eight Universal Language pieces.
- Series stories recorded once and shared by every piece in the series.
- Camera AR in the room view, from the same models.
- The surface map upgrade for the Light Codes lamp.
- More halls, one per series.
- After Dark, when Adrian lists the works with light.
- Launch: replace the flag expression with `true` on `main`. Rollback is reverting that one line.

## Tests that guard the framework

| Guard | Fails when |
|---|---|
| Honest label | A 3D, frames or room part renders without its label |
| Availability | Any page says "available" for a work with no counted original |
| Spacing | Two works on the Wander canvas sit closer than 1.5 times the larger width |
| Banned words | The banned two word phrase from `CLAUDE.md` anywhere, "oracle" on art series pages, an em or en dash in visible copy |
| Collector isolation | Any v2 furniture (menu, tray, globe foot) renders on `/works/:id`, `/viewing/:token` or `/account/*`, or any string in `components/collector/copy.ts` changes |
| First load | Any page pulls the 3D chunk before intent, or exceeds 600 KB on the first screen |
| Fallback | With WebGL blocked, any page shows an error or an empty stage |
| Private files | An SVG layer file, a RAW file or a Blender file is present in the repo or referenced by a public key |
