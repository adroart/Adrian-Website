# Features · the building blocks

[Framework](README.md) · [Spaces](spaces.md) · [Dissection and light](dissection-and-light.md) · [Structure](structure.md)

Two kinds of part. **Foundations** are quiet and used everywhere. **Signatures** are the things a visitor remembers. Each has what it does, what it needs, the technology, how it behaves on a weak phone, how it behaves with reduced motion, and where it sits in the build order at the end.

One technical decision covers most of this file: **all 3D runs on three.js through react-three-fiber, loaded only when a 3D part is about to be seen.** One library for the dissection, the hall and the globe, one canvas on screen at a time, and nothing 3D in the first load of any page.

## Device tiers

Every signature feature picks one of three tiers when it mounts, through one shared hook, `useCapability()`.

| Tier | Who | What they get |
|---|---|---|
| Full | WebGL2, 4 GB memory or more, no data saver | Real time 3D |
| Light | Older or low memory phones, data saver on | Pre-rendered frames or blended photographs, same controls |
| Still | No WebGL, reduced motion, or a failed load | The formed still state and the words |

The Still tier is also what the server renders, so a shared link and a search engine always get a complete page.

---

## Foundations

### F1 · Tokens and type

- **Does.** The colours, spacing, motion timings and the four type roles as CSS variables.
- **Needs.** The palette from the design book (void, char, bone, ink, ash, brass, ember, kerf). The heading role re-pointed to thin capitals.
- **Technology.** CSS custom properties in a v2 stylesheet scoped under a `.v2` class, so the live site is untouched while the flag is off. Heading face: Jost, variable, self hosted, weights 200 and 300. Uppercase, tracking 0.24em, weight 200 from 28 px up and 300 below, never below 13 px.
- **Accessibility.** Thin type is only used large or on labels. All text pairs measured above 4.5:1, and the contrast test is extended to the v2 tokens.
- **Note.** This changes the font rule in `CLAUDE.md`. That file is updated in the same change that ships the tokens, not before.

### F2 · Stage

- **Does.** The dark ground a work floats on: one warm light from the upper left, a soft falloff, fine grain so black does not band.
- **Technology.** CSS only. A radial gradient for the falloff, an SVG noise filter for grain.
- **Fallback.** Grain off with data saver.

### F3 · Work image

- **Does.** Shows a work as a cut-out with its real shadow, at the right size for the screen, and carries it between pages.
- **Needs.** A cut-out per work (transparent PNG source, served as WebP), measured size in centimetres.
- **Technology.** `utils/media.ts` for URLs and sizes. `view-transition-name` per work id for the shared element passage.
- **Fallback.** Where the View Transitions API is missing, a 200 ms cross fade.

### F4 · Text switch

- **Does.** The one control pattern of the site: two to five words in a row, the chosen one underlined in brass. Used for Wander and See all, Drawing, Layers and Finished, the four lights, Day and Evening, Watch, Listen and Read.
- **Technology.** A radio group in plain HTML. State lives in the URL.
- **Accessibility.** Arrow keys move, each option is 44 px tall.

### F5 · Measured rule

- **Does.** A thin vertical rule with centimetre ticks beside a work, scaled to the work, plus the 178 cm outline for human scale.
- **Needs.** Width and height in centimetres per size.
- **Technology.** Inline SVG.

### F6 · Status line

- **Does.** One true sentence about the selected original.
- **Needs.** The stock record. Kept from PR 180: `utils/originals.ts` (`availabilityFor`), `GET /api/originals`, migration 053.
- **Rule.** No counted original, no "available". The fallback sentence is "confirm availability".

### F7 · Honest label

- **Does.** A tiny data label beside anything that is not a plain photograph: PHOTOGRAPH · 8 LIGHT POSITIONS, 3D CONSTRUCTION STUDY, STUDY FROM THE PHOTOGRAPH, ROOM STUDY, VIRTUAL HALL.
- **Rule.** Required by every signature feature below. A test fails if a 3D or room part renders without one.

### F8 · One player

- **Does.** Plays film and audio. Only one thing plays at a time across the site. Shows real duration before the tap. Captions on by default for speech.
- **Needs.** A story record (see Story slot).
- **Technology.** Native `video` and `audio`, 720p MP4 and M4A from R2, WebVTT captions. Grows from `components/MiniPlayer.tsx`.
- **Rule.** Sound never starts without a tap.

### F9 · 3D runtime

- **Does.** Loads three.js, react-three-fiber, the GLB loader and the mesh and texture decoders on demand, and owns the single canvas.
- **Technology.** A lazy chunk, about 180 KB compressed, requested when a 3D part is within one screen of view or on intent (hover or touch on its control). Meshopt for geometry, KTX2 for textures.
- **Fallback.** If the chunk or a model fails, the part drops to the Light or Still tier without an error on screen.

### F10 · Passage

- **Does.** Moving between spaces. The current view parts and dims, the next one's frame draws, its content develops. A tile becomes the work on its page.
- **Technology.** View Transitions API with React Router. 900 ms.
- **Reduced motion.** A 200 ms fade.

---

## Signatures

### S1 · First Line

- **Does.** A work arrives as a drawn gold line, then the photograph develops through it.
- **Needs.** A display drawing per work: a simplified outline as one small SVG. It is a trace made for the screen, approved by Adrian, never a cut file.
- **Technology.** Inline SVG with stroke animation, then a CSS mask reveal of the photograph. No JavaScript library. Draw 1.6 s, develop 1.2 s.
- **Fallback.** With no drawing, the work rises from dark.
- **Reduced motion.** The formed photograph at once.
- **Performance.** The SVG is a few KB and is the first paint, so the signature moment is also the loading state.

### S2 · Dissection

- **Does.** Pulls a piece apart into its real layers in 3D, names each one, and puts it back together onto the real photograph. Drives the Drawing, Layers, Finished control.
- **Needs.** A layer model (one GLB, one mesh per layer), a layer list (name, material, thickness, one sentence), the finished photograph, the display drawing.
- **Technology.** F9 with one model. Scroll linked on desktop, slider and tap on a phone.
- **Fallback.** Light tier: 48 pre-rendered frames scrubbed by the same slider. Still tier: one exploded still with the layer names beside it.
- **Reduced motion.** Three stills, one per step, switched without movement.
- **Full spec.** [dissection-and-light.md](dissection-and-light.md).

### S3 · Light study

- **Does.** Shows a piece under four named lights, and lets the visitor move a lamp around it.
- **Needs.** A light set: four mood photographs and an eight frame raking ring, all from one locked camera.
- **Technology.** Stacked aligned images cross faded with opacity. The lamp steps between the eight ring frames with a quick dissolve, like a light with eight detents, so there are never two shadows at once. No 3D needed. A later upgrade computes a surface map from the same eight frames for a continuous lamp on the flat engraved plates.
- **Fallback.** Loads only the chosen mood. The ring loads on first touch of "Move the light".
- **Reduced motion.** Moods switch without a fade. The lamp becomes eight tap positions.
- **Full spec.** [dissection-and-light.md](dissection-and-light.md).

### S4 · Material close-ups

- **Does.** A strip of five real macro photographs with one line each: grain, edge, detail in raking light, the back, the signature.
- **Needs.** The five photographs.
- **Technology.** Native horizontal scroll with snap. Tap opens `components/ZoomableImage.tsx` for pinch zoom.
- **Fallback.** None needed. It is photographs.

### S5 · Story slot

- **Does.** One slot per piece that holds a film, a voice recording or a text, and can be shared by a whole series.
- **Needs.** A story record: id, kind (film, voice, text), scope (one work or a series), source, poster, real duration, captions, transcript, the works it belongs to.
- **Technology.** F8. Voice plays over the work's photograph with captions. Text opens in place using `components/shared/StoryBody.tsx`.
- **Rule.** The slot says what it is before the tap, and says when it is a series story. With no story, the slot is absent.

### S6 · Wander canvas

- **Does.** The floating collection. Pan, zoom, come forward, return to the same place.
- **Needs.** Cut-outs, measured sizes, and a hang file: an x and y position for each work, generated once by a layout script and then adjustable by hand.
- **Technology.** Plain DOM with CSS transforms on one layer. Not WebGL: 173 works is small enough, and each work stays a real link that a screen reader and a search engine can read. Pointer and pinch handling with `@use-gesture/react`. Image sizes step up as the zoom rises (200, 400, 800, 1600 px) and only works near the view are mounted.
- **Spacing rule.** The gap between two works is at least 1.5 times the larger one's width. The layout script enforces it and a test checks it.
- **Fallback.** On the Still tier, Wander is hidden and See all is the collection.
- **Reduced motion.** No inertia, no fly animation. Steps are instant.
- **Accessibility.** Arrow keys move between works in a stable order. "See all" is always one tap away and is the full equivalent.

### S7 · See all grid

- **Does.** The grid with filters and the Available toggle.
- **Needs.** The catalogue and the stock record.
- **Technology.** CSS grid, filters in URL parameters. Takes the filter logic from PR 180's `CollectionGrid.tsx`.

### S8 · True size

- **Does.** Shows a part of the piece at its real physical size on the visitor's screen.
- **Needs.** Measured size, a high resolution photograph (at least 60 pixels per centimetre of the work).
- **Technology.** CSS sizing from a calibration value. First use asks the visitor to match an outline to a bank card, once, stored on the device. Until then the label reads APPROXIMATE SIZE.

### S9 · Room view

- **Does.** Hangs the piece at true scale on a real photographed wall, in day or evening light.
- **Needs.** Room photographs with a known wall width and the pixel positions of two points that width apart. The cut-out. The Gallery and Evening frames from the light set.
- **Technology.** An image with the cut-out positioned by CSS at the computed scale, with a soft shadow matched to the room's light direction. No 3D.
- **Later.** "Place it on your wall" uses `<model-viewer>` with the piece's GLB (and a USDZ copy for iPhone) for camera AR at true scale. The layer model from S2 makes this nearly free.

### S10 · Gallery hall

- **Does.** A walk along a rail through a 3D hall with works at true scale.
- **Needs.** One hall model (a simple room with baked light, about 1 MB), a hall file listing up to twelve works with their wall positions, the cut-outs and sizes.
- **Technology.** F9. The camera follows a spline. Scroll position or drag sets the place along it. Works are textured planes with a thin real edge, lit by the baked light plus one warm spot each. Only the three nearest works carry full size textures.
- **Fallback.** Light and Still tiers get a horizontal strip of the same works at relative scale on a wall image, with the same labels and links.
- **Reduced motion.** The camera jumps from stop to stop with a fade.
- **Accessibility.** Forward and Back are real buttons. Each stop is a link in document order.

### S11 · Globe

- **Does.** The Atlas globe and the small Globe foot. Gold lines on bronze, one light per placed work.
- **Needs.** The public placements from `/api/atlas` (work id, city, coordinates rounded to city level). Coastline data: Natural Earth at 1:110m, about 100 KB as TopoJSON.
- **Technology.** F9, custom built. A sphere with a dark bronze metal material, coastlines and a 15 degree graticule as gold line geometry sitting just above the surface, and placements as small emissive points with a soft additive halo. One warm key light from the upper left so the lines catch it as the globe turns. No library globe: the look is the whole point, and library globes look like dashboards.
- **Globe foot.** A pre-rendered still of the globe for six fixed rotations, with the lights drawn over it on a 2D canvas from the same data. It never loads 3D. On the Atlas page the full globe replaces it.
- **Fallback.** The Atlas on Light and Still tiers shows the still globe and the city list.
- **Reduced motion.** No idle turning.
- **Rule.** Lights come only from public placement data. The component has no way to add a light by hand, except the studio ember and Adrian's own public venue list, which are a separate labelled source.

### S12 · Doors and the conversation

- **Does.** The two commission doors, and the one question at a time flow behind each.
- **Needs.** Two door photographs. The question sets. The inquiry endpoint.
- **Technology.** CSS for the doors (two image halves that part on a transform). The conversation is a small state machine over plain form fields, posting to the existing `/api/inquire` with a `door` value. The drawn frame that gains lines as the visitor types is an SVG whose strokes are revealed by character count.
- **Reduced motion.** The door opens with a fade.

### S13 · Held

- **Does.** A slim tray that holds what the visitor saved (a work and size, a film moment, a light) and becomes the inquiry.
- **Needs.** Nothing from Adrian.
- **Technology.** `localStorage` only, no account, no server. It appears after the first save and never inside collector spaces.
- **Rule.** It shows exactly what will be sent. Nothing is sent silently.

### S14 · Stations

- **Does.** The five stations of The Making: one work held in the same place while its state changes.
- **Needs.** Five frames from one locked camera, one sentence each.
- **Technology.** A sticky figure one screen tall whose image cross fades as each station's text passes. CSS scroll driven animation where supported, steps otherwise.

### S15 · Cabinet drawers

- **Does.** The three Light Codes drawers that slide open to show plates at true relative size.
- **Technology.** CSS transforms and `details` elements, so they work without JavaScript.

---

## Build order

Built in this order so that every step leaves a site that works.

| Step | Parts | Why here |
|---|---|---|
| 1 | F1 tokens and type, F2 stage, F4 text switch, F7 honest label | Everything else stands on these |
| 2 | F3 work image, F5 rule, F6 status line, S7 See all, the piece page shell with three layers | A buyer can already find a piece and ask about it |
| 3 | F10 passage, S1 First Line, the Opening without the parting | The site now feels like version 2 |
| 4 | S4 close-ups, S3 Light study (moods first, lamp second) | Photographs only, so real content can go in the day it is shot |
| 5 | F8 one player, S5 Story slot, the Reading Room restyle | Voice and film |
| 6 | F9 3D runtime, S2 Dissection on one piece, then the parting on the Opening | The headline feature, on the foundations it needs |
| 7 | S6 Wander canvas | Needs the cut-outs and the hang file |
| 8 | S11 Globe and Globe foot | Reuses the 3D runtime |
| 9 | S9 Room view, S8 True size | Needs room photographs |
| 10 | S12 doors and conversation, S13 Held | Reuses the inquiry |
| 11 | S10 Gallery hall | The largest 3D build, last, when the runtime is proven |
| 12 | S14 stations, S15 drawers, The Making | When the station frames exist |

## Budgets

| Thing | Limit |
|---|---|
| First screen of any page | Under 600 KB, no 3D code |
| 3D runtime chunk | About 180 KB compressed, loaded once |
| One layer model | Under 1.5 MB for phones, under 3 MB for desktop |
| One light set as delivered | Each frame under 250 KB at 1600 px. Moods load one at a time |
| Hall model with twelve works | Under 4 MB before the works' full size textures |
| Frame rate target | 60 on desktop, 30 held steadily on a four year old phone, or the part drops a tier |
