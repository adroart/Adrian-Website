---
layer: plan
status: living
date: 2026-12-16
owner: Adrian
sites: art
supersedes: none
superseded_by: none
---

# Features · the building blocks

[Framework](README.md) · [Pages](spaces.md) · [Take-apart and light](dissection-and-light.md) · [Structure](structure.md)

Two kinds of part. **Foundations** are quiet and used everywhere. **Signatures** are the things a visitor remembers. Each has what it does, what it needs, the technology, how it behaves on a weak phone, how it behaves with reduced motion, and where it sits in the build order at the end.

One technical decision covers most of this file: **all 3D runs on three.js through react-three-fiber, loaded only when a 3D part is about to be seen.** One library for the halls and the globe, one canvas on screen at a time, and nothing 3D in the first load of any page. The take-apart does not use it: it is flat layer pictures moved with CSS, by Adrian's decision of 15 December.

Two rules cover every part below. **A control appears only when its content exists.** **Every picture says what it is: Photograph, Render or Modelled room.**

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
- **Technology.** CSS custom properties in a v2 stylesheet scoped under a `.v2` class, so the live site is untouched while the flag is off. Heading face: Jost, variable, self hosted, weights 200 and 300. Uppercase, tracking 0.2em, weight 300 at every size, never below 13 px (Adrian's choice, 16 December 2026).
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

- **Does.** The one control pattern of the site: two to five words in a row, the chosen one underlined in brass. Used for Wander and See all, Drawing, Layers and Finished, the views, the lights, the halls, the room types, Read, Watch and Listen.
- **Technology.** A radio group in plain HTML. State lives in the URL.
- **Rule.** The switch takes its options from the data. An option with no content behind it is not rendered, and a switch left with one option is not rendered at all.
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

- **Does.** A tiny data label beside every picture that could be mistaken for something else. It begins with one of three words and nothing else:
  - **PHOTOGRAPH.** A camera pointed at the real thing. A work placed on a real photographed wall is PHOTOGRAPH · PLACED TO SCALE. A ring of raking frames is PHOTOGRAPH · 8 LIGHT POSITIONS.
  - **RENDER.** Anything made by a computer or an image model: the take-apart, a mockup picture of a piece in a hotel lobby. A Render of a room is shown on the v2 preview only (Adrian's pick of 16 December) and is replaced by a real photograph, or by nothing, at launch.
  - **MODELLED ROOM.** The halls.
- **Rule.** Required by every signature feature below. A detail may follow the word after a middle dot. A test fails if a take-apart, hall or room part renders without one of the three. On the v2 preview only, a fourth word, PLACEHOLDER, marks stand-in content.

### F8 · One player

- **Does.** Plays film and audio. Only one thing plays at a time across the site. Shows real duration before the tap. Captions on by default for speech.
- **Needs.** A story record (see Story slot).
- **Technology.** Native `video` and `audio`, 720p MP4 and M4A from R2, WebVTT captions. Grows from `components/MiniPlayer.tsx`.
- **Rule.** Sound never starts without a tap.

### F9 · 3D runtime

- **Used by.** The halls and the globe only.
- **Does.** Loads three.js, react-three-fiber, the GLB loader and the mesh and texture decoders on demand, and owns the single canvas.
- **Technology.** A lazy chunk, about 180 KB compressed, requested when a 3D part is within one screen of view or on intent (hover or touch on its control). Meshopt for geometry, KTX2 for textures.
- **Fallback.** If the chunk or a model fails, the part drops to the Light or Still tier without an error on screen.

### F10 · Passage

- **Does.** Moving between spaces. The current view parts and dims, the next one's frame draws, its content develops. A tile becomes the work on its page.
- **Technology.** View Transitions API with React Router. 900 ms.
- **Reduced motion.** A 200 ms fade.

---

## Signatures

### FS1 · First Line

- **Does.** A work arrives as a drawn gold line, then the photograph develops through it.
- **Needs.** A display drawing per work: a simplified outline as one small SVG. It is a trace made for the screen, approved by Adrian, never a cut file.
- **Technology.** Inline SVG with stroke animation, then a CSS mask reveal of the photograph. No JavaScript library. Draw 1.6 s, develop 1.2 s.
- **Fallback.** With no drawing, the work rises from dark.
- **Reduced motion.** The formed photograph at once.
- **Performance.** The SVG is a few KB and is the first paint, so the signature moment is also the loading state.

### FS2 · Take-apart

- **Does.** Takes a piece apart into its real layers, names each one, and puts it back together onto the real photograph. Five moments: together (the photograph), separating, open with a caption per layer ("3 of 8 · name · material · thickness"), one layer forward, back together. Drives the Drawing, Layers, Finished control.
- **Needs.** One softened picture per layer, a layer list (name, material, thickness, one sentence), the finished photograph, the display drawing.
- **Technology.** Flat layer pictures on CSS 3D planes, spaced by their real thickness. No three.js and no mesh. Built in Phase 1 as a placeholder on random shapes (`components/v2/piece/dissection/`), and it stays a placeholder until Adrian sends his vector files.
- **Controls.** Scroll drives it on a computer. A horizontal slider drives it on a phone. Left and right arrow keys step through the moments and then layer by layer, everywhere. The three words jump to their stops.
- **Reduced motion.** Five stills, one per moment, switched without movement.
- **Fallback.** The same five stills and the layer list.
- **Rule.** The browser only ever gets softened layer pictures: raster images with feathered edges at screen resolution. Never a vector outline that could be cut from, and never a mesh. The build check fails if a real layer carries a path.
- **Label.** RENDER.
- **Which pieces.** Only pieces whose layer files Adrian has sent (his pick of 16 December: "Film only for some"). A piece without files can instead carry a film or a few frames of the real piece opened up, which is not this feature: it is the view word OPENED in FS4, played by F8, labelled PHOTOGRAPH. Every other piece has neither. Light Codes have no take-apart at launch.
- **Full spec.** [dissection-and-light.md](dissection-and-light.md).

### FS3 · Light study

- **Does.** Shows a piece in up to three lights: DAY · EVENING · LIT. Lit is the piece's own light switched on in the dark, for light works. Where a ring was shot, lets the visitor move a lamp around the piece.
- **Needs.** The lights from one locked camera: Day always, Evening and Lit when shot. Optional: an eight frame raking ring.
- **Technology.** Stacked aligned photographs cross faded with opacity. The lamp steps between the eight ring frames with a quick dissolve, like a light with eight detents, so there are never two shadows at once. No 3D needed. A later upgrade computes a surface map from the same eight frames for a continuous lamp on the flat engraved plates.
- **Rule.** Each word appears only when its photograph exists. "Move the light" appears only when the ring exists. With Day alone, the row is absent.
- **Fallback.** Loads only the chosen light. The ring loads on first touch of "Move the light".
- **Reduced motion.** Lights switch without a fade. The lamp becomes eight tap positions.
- **Label.** PHOTOGRAPH.
- **Full spec.** [dissection-and-light.md](dissection-and-light.md).

### FS4 · Views

- **Does.** The picture row of a piece: FRONT · SIDE · CLOSE · SCALE · BACK. Close is a short strip (grain, finest detail, signature) with one line each. Scale is the piece beside Adrian or a 178 cm outline, and leads to True size and In your room. Objects add IN USE and worn pieces add WORN. A piece with no layer files can add OPENED: a film or up to five frames of the real piece apart on the bench or before glue up (C41, C07).
- **Needs.** The photographs. Front is the Day frame of the light set.
- **Technology.** F4 for the row. Close uses native horizontal scroll with snap, and tap opens `components/ZoomableImage.tsx` for pinch zoom.
- **Rule.** Each word appears only when its photograph exists. With Front alone, the row is absent.
- **Label.** PHOTOGRAPH.

### FS5 · Story slot

- **Does.** One slot per piece that holds a film, a voice recording or a text, and can be shared by a whole series.
- **Needs.** A story record: id, kind (film, voice, text), scope (one work or a series), source, poster, real duration, captions, transcript, the works it belongs to.
- **Technology.** F8. Voice plays over the work's photograph with captions. Text opens in place using `components/shared/StoryBody.tsx`.
- **Rule.** The slot says what it is before the tap, and says when it is a series story. With no story, the slot is absent.

### FS6 · Wander canvas

- **Does.** The floating collection. Pan, zoom, come forward, return to the same place.
- **Needs.** Cut-outs, measured sizes, and a hang file: an x and y position for each work, generated once by a layout script and then adjustable by hand.
- **Technology.** Plain DOM with CSS transforms on one layer. Not WebGL: 173 works is small enough, and each work stays a real link that a screen reader and a search engine can read. Pointer and pinch handling with `@use-gesture/react`. Image sizes step up as the zoom rises (200, 400, 800, 1600 px) and only works near the view are mounted.
- **Spacing rule.** The gap between two works is at least 1.5 times the larger one's width. The layout script enforces it and a test checks it.
- **Fallback.** On the Still tier, Wander is hidden and See all is the collection.
- **Reduced motion.** No inertia, no fly animation. Steps are instant.
- **Accessibility.** Arrow keys move between works in a stable order. "See all" is always one tap away and is the full equivalent.

### FS7 · See all grid

- **Does.** The grid with filters and the Available toggle.
- **Needs.** The catalogue and the stock record.
- **Technology.** CSS grid, filters in URL parameters. Takes the filter logic from PR 180's `CollectionGrid.tsx`.

### FS8 · True size

- **Does.** Shows a part of the piece at its real physical size on the visitor's screen.
- **Needs.** Measured size, a high resolution photograph (at least 60 pixels per centimetre of the work).
- **Technology.** CSS sizing from a calibration value. First use asks the visitor to match an outline to a bank card, once, stored on the device. Until then the label reads APPROXIMATE SIZE.

### FS9 · Room view

- **Does.** Hangs the piece at true scale on a real photographed wall, in day or evening light.
- **Needs.** Six wall photographs of several room types, each with a measured mark: a known wall width or two tape marks a known distance apart, and the pixel positions of those two points. The cut-out. The Day and Evening frames from the light set.
- **Rule.** Real photographed walls only, each with its measurement. A room type appears only when its wall exists. Label: PHOTOGRAPH · PLACED TO SCALE.
- **Technology.** An image with the cut-out positioned by CSS at the computed scale, with a soft shadow matched to the room's light direction. No 3D.
- **Later.** "Place it on your wall" places the piece as a flat picture at true scale in the phone camera. It is built from the cut-out, not from any layer file.

### FS10 · Halls

- **Does.** A walk along a rail through a modelled hall with works at true scale. Four halls from one set: Cabinet (small works), Hall, Nave (large works), Dark Room (light works, the same set with the lights down).
- **Needs.** One modelled set with three room sizes and a dark state (baked light, about 1 MB each), a hall file listing the works of each hall with their wall positions, the cut-outs and sizes. For the Dark Room, each work's Lit photograph.
- **Technology.** F9. The camera follows a spline. Scroll position or drag sets the place along it. Works are flat pictures with a thin real edge, lit by the baked light plus one warm spot each. Only the three nearest works carry full size textures. In the Dark Room the works are their Lit photographs and are the only light.
- **Rule.** One consistent set: same materials, same light, same door in all four, so they read as one building. A hall appears in the switch only when it has works.
- **Fallback.** Light and Still tiers get a horizontal strip of the same works at relative scale on a still of the set, with the same labels and links. This is the Phase 1 build.
- **Reduced motion.** The camera jumps from stop to stop with a fade.
- **Accessibility.** Forward and Back are real buttons. Arrow keys step between stops. Each stop is a link in document order.
- **Label.** MODELLED ROOM.

### FS11 · Globe

- **Does.** The Atlas globe and the small Globe foot. Gold lines on smooth bronze, one light per placed work. On the Atlas page it is live: it turns, and it can be dragged and brought closer. Bronze here is the globe's colour, never the material of a work (canon/rulings.md W14).
- **Needs.** The public placements from `/api/atlas` (work id, city, coordinates rounded to city level). Coastline data: Natural Earth at 1:110m, about 100 KB as TopoJSON.
- **Technology.** F9, custom built. A smooth sphere with a warm bronze metal material and no relief (no raised mountains, no terrain, no height map: the first mockup's mountains looked scorched), coastlines and a 15 degree graticule as gold line geometry sitting just above the surface, and placements as small emissive points with a soft additive halo. One warm key light from the upper left so the lines catch it as the globe turns. No library globe: the look is the whole point, and library globes look like dashboards.
- **Globe foot.** A pre-rendered still of the globe for six fixed rotations, with the lights drawn over it on a 2D canvas from the same data. It never loads 3D. On the Atlas page the full globe replaces it.
- **Fallback.** The Atlas on Light and Still tiers shows the still globe and the city list.
- **Reduced motion.** No idle turning.
- **Every work is a light** (16 December). Four kinds: placed (on the surface, at a city), venue (on the surface), studio (one ember), and work (every other work in the catalogue, turning in a slow ring around the globe). The feed already returns a light for every work, with a city only where a caretaker gave one. A ring light is the same point geometry, about 170 more points.
- **Rule.** Surface lights come only from public placement data. The component has no way to add a surface light by hand, except the studio ember and Adrian's own public venue list, which are a separate labelled source. It never reads a caretaker's name, even where the feed carries one.

### FS12 · Doors and the conversation

- **Does.** The two commission doors, and the one question at a time flow behind each.
- **Needs.** Two door photographs. The question sets. The inquiry endpoint.
- **Technology.** CSS for the doors (two image halves that part on a transform). The conversation is a small state machine over plain form fields, posting to the existing `/api/inquire` with a `door` value. The drawn frame that gains lines as the visitor types is an SVG whose strokes are revealed by character count.
- **Reduced motion.** The door opens with a fade.

### FS13 · Held

- **Does.** A slim tray that holds what the visitor saved (a work and size, a film moment, a light) and becomes the inquiry.
- **Needs.** Nothing from Adrian.
- **Technology.** `localStorage` only, no account, no server. It appears after the first save and never inside collector spaces.
- **Rule.** It shows exactly what will be sent. Nothing is sent silently.

### FS14 · Stages

- **Does.** The five stages of Coming into form (Drawn, Cut, Painted, Assembled, Lit): one work held in the same place while its state changes. Drawn can open with the drawing time lapse.
- **Needs.** Five frames from one locked camera, one sentence each. A stage appears only when its frame exists.
- **Technology.** A sticky figure one screen tall whose image cross fades as each stage's text passes. CSS scroll driven animation where supported, steps otherwise.

### FS15 · Plate drawers

- **Does.** The three Light Codes drawers that slide open to show plates at true relative size.
- **Technology.** CSS transforms and `details` elements, so they work without JavaScript.

### FS16 · In the Atlas

- **Does.** The band at the foot of every piece page: the work's light, where it lives, what it belongs to, its kin, its companion card in the Mandala Codes, and the way in for a caretaker.
- **Needs.** `whereItLives(workId)`: one selector over the stock record, the public feed and Adrian's venue list. The companion link from `utils/universalLanguage.ts` (`companionCardUrl`). Adrian's yes or words (C38, C39).
- **Technology.** Plain HTML over the Globe foot still. No 3D.
- **Rule.** Each part is absent without a record behind it. No caretaker's name, words, price or address is ever read into it. It never invites a visitor to leave an intention: that belongs to caretakers, inside the collector pages.
- **Full spec.** [atlas-woven.md](atlas-woven.md).

### FS17 · Thread

*Superseded 16 December 2026, see canon/rulings.md (A15): there is no thread. Brass grid lines join the artworks on the globe instead. The text below is kept for history.*

- **Does.** One 1 px brass hairline from the work a page is about to that work's light on the Globe foot. It ends at a city, at the studio ember, or in the ring.
- **Technology.** Inline SVG and CSS. On a computer a line down the left gutter that curves into the foot. On a phone a line inside the foot only, plus one data line in words under the work that jumps to the foot.
- **Reduced motion.** The line is simply present. It never draws itself.
- **Rule.** On every public page, on no collector page. Text and line only, never an icon.

### FS18 · Works become lights

- **Does.** The passage between Wander and Globe: each work shrinks to its light and travels to its place, and opens again on the way back.
- **Technology.** F10 for the page change, with the cut-outs handed to the globe canvas as starting positions. Needs F9.
- **Reduced motion and fallback.** A 200 ms fade between the two views.

---

## Build order

Built in this order so that every step leaves a site that works.

| Step | Parts | Why here |
|---|---|---|
| 1 | F1 tokens and type, F2 stage, F4 text switch, F7 honest label | Everything else stands on these |
| 2 | F3 work image, F5 rule, F6 status line, FS7 See all, the piece page shell with three layers | A buyer can already find a piece and ask about it |
| 3 | F10 passage, FS1 First Line, the Opening without the parting | The site now feels like version 2 |
| 4 | FS4 views, FS3 Light study (Day, Evening and Lit first, lamp second) | Photographs only, so real content can go in the day it is shot |
| 5 | F8 one player, FS5 Story slot, the Journal | Voice and film |
| 6 | FS2 Take-apart with real layer pictures, then the parting on the Opening | Waits for Adrian's vector files. The placeholder is already built and nothing more is built before they arrive |
| 7 | FS6 Wander canvas | Needs the cut-outs and the hang file |
| 8 | F9 3D runtime, FS11 Globe and Globe foot | The first real 3D on the site |
| 9 | FS9 Room view, FS8 True size | Needs room photographs |
| 10 | FS12 doors and conversation, FS13 Held | Reuses the inquiry |
| 11 | FS10 Halls: the Hall first, then Cabinet and Nave, then the Dark Room | The largest 3D build, last, when the runtime is proven |
| 12 | FS14 stages, FS15 drawers, Coming into form | When the stage frames exist |

The woven Atlas (16 December) adds three parts to this order. **FS16 In the Atlas and FS17 Thread go in straight after step 3** (FS17 superseded 16 December 2026, see canon/rulings.md), with the menu change and the third switch word, because they need no 3D and no new content. The ring of every work is part of step 8. **FS18 follows step 8**, once both the canvas and the globe exist. The full list is steps AW1 to AW10 in [atlas-woven.md](atlas-woven.md).

## Budgets

| Thing | Limit |
|---|---|
| First screen of any page | Under 600 KB, no 3D code |
| 3D runtime chunk | About 180 KB compressed, loaded once |
| One take-apart | Under 1.2 MB for all its layer pictures, under 300 KB for the five stills |
| One light set as delivered | Each frame under 250 KB at 1600 px. Lights load one at a time |
| One hall with twelve works | Under 4 MB before the works' full size textures |
| Frame rate target | 60 on desktop, 30 held steadily on a four year old phone, or the part drops a tier |
