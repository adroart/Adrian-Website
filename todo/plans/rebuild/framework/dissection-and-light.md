---
layer: plan
status: living
date: 2026-12-16
owner: Adrian
sites: art
supersedes: none
superseded_by: none
---

# The take-apart, and the light

[Framework](README.md) · [Features](features.md) · [Creation list](creation-list.md) · The deep spec of the two features Adrian asked for on 15 December 2026. The file keeps its old name so links hold. The feature is called the take-apart everywhere a person reads it.

His words: "One of the things I don't see is the piece getting pulled apart and put back together. Using 3D files, I really like that as well. The dissection of the art." and "when we're in a physical art piece, I'm not seeing renders of that or they can understand the different aspects or the lightings."

**Later the same evening (Adrian):** "The 3D portion, I am going to feed you the vector files so don't build that anymore. Just have a placeholder for what it is and know how to do it. You can do some random SVG, you don't have to use my art." So the take-apart stays a placeholder driven by random abstract layers (`components/v2/piece/dissection/`), wired the way the real files will plug in. Nothing more is built until he hands them over.

> **Superseded 16 December 2026 (canon/rulings.md P11).** He sent the six-layer file and asked for the machinery to be built. The real take-apart now lives in `components/v2/three/` (extruded display mesh, baked frames for phones, model served only to the site by `functions/v2/model/[name].js`). Build a model with `scripts/v2/build-layer-model.ts` and its frames with `scripts/v2/bake-layer-frames.ts`.

Three decisions up front:

1. **The take-apart is made from the layer files Adrian already cuts from**, turned into pictures. Not a scan, not an artist's impression, and not a 3D mesh.
2. **The browser only ever gets softened layer pictures, never cuttable vectors.** The files he cuts from never leave his machine.
3. **Light is photographed, not rendered.** One locked camera, the piece by Day, in the Evening, and Lit where it carries its own light.

The split is deliberate. The take-apart shows how the piece is built and is labelled RENDER. The photographs show how it really looks and are labelled PHOTOGRAPH.

---

# Part one · The take-apart

## What the visitor sees

The piece page opens on the finished work, a photograph. Under it are three words: DRAWING · LAYERS · FINISHED. Drawing is the gold line the piece began as (First Line). Between Layers and Finished the take-apart runs through five moments:

1. **Together.** The assembled piece, the real photograph.
2. **Separating.** The piece turns about 28 degrees to the side and tips 12 degrees, and its layers slide apart along the depth, back panel first.
3. **Open.** The whole stack stands open like the pages of a book seen from the corner. The spread is about 1.2 times the width of the piece. Each layer carries a caption that counts it:

   ```
   5 OF 5 · THE GATE · MAPLE, PAINTED · 3 MM
   4 OF 5 · THE VINES · WALNUT · 3 MM
   3 OF 5 · THE FIELD · BIRCH, GOLD LEAF · 3 MM
   2 OF 5 · THE DEEP · BIRCH, PAINTED · 6 MM
   1 OF 5 · THE GROUND · BACK PANEL · 6 MM
   ```

   Those names are placeholders to show the form. The real names, materials and thicknesses are Adrian's (creation list C06 and C28). A piece with eight layers reads "3 of 8".
4. **One layer forward.** Touching a layer, or stepping to it, brings it forward, dims the others, and shows one sentence from him about it.
5. **Back together.** The layers close, back to front, each one landing with a small settle. The piece turns to face the visitor and rests on the real photograph. It always ends on the photograph. "Show photograph" jumps there at any time.

A tiny label stays on screen while the layers are showing: RENDER.

## Controls

| Where | What drives it |
|---|---|
| Computer | Scroll. The stage is sticky and one screen tall, the section behind it is three screens long, and native scroll runs the five moments. The page is never locked: the scroll bar always moves, "Skip" is visible, and the three words jump to each stop |
| Phone | A slider. One horizontal thumb slider under the stage, with the three words as stops and a gentle magnet at each. Horizontal, so it never fights the vertical scroll. The stage sits in the normal page and is never pinned |
| Keyboard, everywhere | Arrow keys. Right and left step through the five moments, and in the open state step layer by layer, 1 of 8 to 8 of 8. Escape returns to the photograph |
| Reduced motion | Five stills, one per moment, switched without movement, with the layer list beside them |

More on a computer: while open, dragging turns the stack up to 40 degrees either way, and captions sit to the right of the stack with hairline leaders.

More on a phone, where most people will meet this: the stage is the full width and about 70% of the screen height. While open, a sideways drag on the stage turns the stack up to 25 degrees, and an up or down drag still scrolls the page. Captions move below the stage as a numbered list of rows, 48 px each. Tapping a row brings that layer forward and opens its sentence in place. "Next layer" walks through them one by one, which is the best way to use it with one hand. A text link "Open" takes the stage full screen, with "Close" in the corner.

Nothing loads until the visitor reaches the stage or touches the control. Until then the stage is the photograph. On a weak phone or a failed load, the five stills stand in.

## The placeholder that is built, and how the real files plug in

Built 15 December 2026 in `components/v2/piece/dissection/`. It runs today on random abstract layers.

- **The shape of the data.** `Dissection` takes one `DissectionSet`: a shared `viewBox` and `layers: { id, name, svgPath | url, thicknessMm, material?, note? }[]`, back panel first (`types.ts`). Every layer is drawn in the same frame, so they line up the way the layers on one artboard do.
- **Today.** `randomLayers(seed)` makes five to seven abstract layers, seeded by the catalogue id so a piece always gets the same stack, named Layer 1 Back board, Ground, Field and so on. The set carries `placeholder: true`, which shows the label "Placeholder layers, not the real piece". It only renders on the v2 preview. `svgPath` exists for these random shapes only.
- **How it moves.** Plain DOM with CSS 3D transforms, no three.js: each layer is a flat plane, `translateZ` from `offsets.ts` (closed at the true stacked depth from `thicknessMm`, fully open about 1.2 times the stage width), and the stack turns `rotateX` 12 and `rotateY` -28 degrees as it opens. A horizontal slider drives it. Tapping a layer row brings that layer forward and dims the rest.
- **Still to add to the placeholder** (small, and the only work on it before the files arrive): scroll drive on a computer, left and right arrow keys, the "3 of 8" caption form, and five stills for reduced motion in place of the side by side list.
- **When Adrian's files arrive (C05, C06, C28).** A build step on his machine turns each layer into a softened picture (below) and writes one entry per layer into `data/v2/experience.ts` under `layers.stack`, with the picture key, the name, the material and the thickness. The page then passes `{ layers, placeholder: false }` with every layer on `url`, never `svgPath`. The label switches to RENDER.
- **Before it goes public.** `layers.approvedOn` must be set (C08). `hasApprovedLayers()` gates it; with no date the three word control stays preview only.

The light switcher (`components/v2/piece/light/`) is the same kind of stand-in: it applies a filter and a wash to the one existing photograph, labelled as a preview, until the real photographs (C11) exist. When they do, each word cross fades to its real photograph from `light.moods`, and the filters are deleted.

## What makes it possible · source files

Adrian draws each piece as a stack of vector layers and cuts each one from a sheet. Those files, with each sheet's thickness, are already a complete description of the piece.

| Source | What exactly | Why |
|---|---|---|
| Layer outlines | One vector file per layer, exported from the files he cuts from, all on the same artboard so they line up | The shape of each layer |
| Layer sheet | A short table: order from back to front, wood or material, sheet thickness in mm, any spacer or air gap, finish | The depth and the captions |
| Finished photograph | Straight on, even light, colour checked. This is the Day frame of the light set, so it is shot once for both features | The colour of every visible surface, and the frame the take-apart lands on |
| Layer photographs | Each painted layer lying flat, shot from above, before glue up. Only possible for pieces not yet assembled | The colour of the parts that end up hidden under other layers |

**For a piece that is already assembled**, the hidden parts of each lower layer cannot be photographed. They are filled with that layer's own finish, sampled from where it is visible. That is honest for a picture labelled RENDER. For every new piece from now on, two extra minutes with a camera before glue up (C07) gives the real thing.

**Why not a 3D scan.** A scan produces one fused skin. It cannot be taken apart, because it does not know where one layer ends and the next begins.

**Why not an invented 3D impression.** It would be invented geometry, and the honesty rule forbids implying a construction that is not the real one.

## Never cuttable vectors in the browser

> **16 December 2026 (Adrian):** the six layer pictures of the mandala may stay public for now. Once the 3D file exists, the vector-derived pictures are removed and the model is locked down so it cannot simply be downloaded. The steps are ticket 2C.6 in [the backlog](../backlog.md).

This is a rule, not a preference.

- The vector files never leave the private build. They are not in the repo and not in R2.
- A script on Adrian's machine opens each layer outline, fills it with its colour from the Day photograph or the layer's own photograph, and saves it as a **softened layer picture**: a raster image with transparency, at screen resolution (about 1600 px on the long side), its edge feathered by a few pixels, alignment holes and hidden joinery removed. The same script writes the five stills.
- What ships is those pictures and nothing else. No SVG outline, no path data, no mesh, no file that carries real dimensions.
- The build check fails if a real layer carries a path, or if a layer picture key is not a raster image.
- The display drawing used by First Line is a different thing: one loose gold line traced from the photograph for the screen, approved by Adrian (C09). It is not exported from a cut file and has no layer outlines in it. If he would rather it were a picture too, it becomes one.
- A plain truth for Adrian to weigh: anything shown can be traced by a determined person, including a photograph. Softened pictures at screen size do not make that meaningfully easier.

Adrian looks at each result on his phone and says yes or no (C08). Nothing is published before that.

## Which pieces first

| Order | Piece | Why |
|---|---|---|
| 1 | Doorways Of The Unknown, Universal Language 48, 90 cm (UL-102) | The opening work. Square and regular, so it is the easiest first one, and its parting also drives the opening |
| 2 | Blue Sun, Mandala (MAN-004) | Round, hand painted, with stones. Shows the hand, and proves the routine on a second family |
| 3 | Path of the Ordinary, Signature Piece (SIG-107) | The most dramatic stack and an irregular outline |
| Then | Universal Language in batches of eight | Same construction as number 1. The aim is all 64 |
| Not for launch | Light Codes | They are shown as engravings. Adrian, 16 December: "Engravings for launch." Their control is DRAWING · ENGRAVED, and their depth is shown by light, in part two. A Light Code built from more than one layer can be looked at again after launch |

The order is Adrian's to change. It starts when he sends files, and not before.

## Pieces with no files yet

Adrian's pick of 16 December, on whether every piece should get the take-apart: "Film only for some." So there are three levels, and a piece sits at exactly one.

| Level | Which pieces | What the visitor gets | Label |
|---|---|---|---|
| The take-apart | Only pieces whose layer files Adrian has sent | The full feature above: layer by layer, named, driven by the three words | RENDER |
| Opened | Some pieces he chooses, with no files | A short film, or up to five frames, of the real piece apart on the bench or laid out before glue up. One view word, OPENED, in the view row. No three word control | PHOTOGRAPH |
| The photograph | Every other piece | The plain photograph. It loses nothing | PHOTOGRAPH |

There is no fake depth effect standing in for the real thing, at any level. Nothing is built for the Opened level beyond the view word and the player that already exist. It waits for his film or frames (C41, and C07 for new pieces).

---

# Part two · Light and views

## The decision: photograph it

| Way | Verdict |
|---|---|
| **Photographed.** A locked camera, a light changed between frames, a small fixed set of frames per piece | **Recommended.** It is the real object, real paint, real shadow |
| Rendered by a computer | No. Computer lit wood and hand paint look synthetic at exactly the moment a collector is judging the finish |
| Relightable capture with a dome or a scanner | No, not as a separate job. The optional eight frame ring below is the same idea in its simplest form |

## What the visitor sees

Under the take-apart on the piece page, two rows of words. Every word appears only when its photograph is real.

**Views: FRONT · SIDE · CLOSE · SCALE · BACK**

| View | Shows |
|---|---|
| Front | The catalogue face, straight on. This is the Day photograph |
| Side | The piece from the side at an angle, the layers stacked like strata, the true thickness |
| Close | A short strip: the grain, the finest cut or engraved or painted part, the signature. One line each |
| Scale | The piece beside Adrian, whole figure. Until that exists, beside a 178 cm outline. Then "See at actual size" and "View in your room" |
| Back | The back panel, the hanging fixing, any label or plate |

Objects add IN USE and worn pieces add WORN, on the same page.

**Light: DAY · EVENING · LIT**

- **Day.** Even daylight. The catalogue face. This is the default.
- **Evening.** One warm lamp, low, in a darkened room. The piece as it will look at night at home. The page ground dims with it.
- **Lit.** For light works only: the room dark and the piece's own light switched on. Day is the same piece switched off, so the two words are also its off and on.

Choosing a word cross fades the photograph over half a second. The lights are made with studio lamps, so the page never claims a time of day beyond the two plain words.

**Move the light**, where a ring was shot. Beside the light row, "Move the light" opens the lamp: a small ring around the piece with eight positions. Dragging round the ring, or moving the pointer on a computer, moves a hard raking light between eight real photographs, and the shadow visibly swings around every layer. Label: PHOTOGRAPH · 8 LIGHT POSITIONS. It is shot first for the Light Codes engravings, where it matters most, and for any hero piece Adrian wants it on. With no ring, the words are not there.

## Phone

- Each row fits one line at 360 px. The photograph is full width. Only the chosen photograph is loaded.
- "Move the light" on a phone is a drag around a ring drawn over the lower part of the photograph, with the eight positions as soft stops. A drag along the ring never scrolls the page. Lifting the finger leaves the light where it is.
- Close is a sideways swipe strip with snap. Tap for pinch zoom.

## How the lamp works

The eight ring frames are aligned and stacked. The lamp angle picks the nearest frame, and moving between two positions is a quick 150 ms dissolve, not a held half blend, so there are never two shadows at once. It feels like a light with eight detents.

**Later upgrade, no reshoot.** For Light Codes plates, which are flat with a shallow engraved line, the same eight frames can be processed once into a surface map, so the lamp moves continuously and can also be lowered toward the surface.

## The capture recipe · one evening with one piece

This is written so Adrian can do it alone. It is session 3 on the [creation list](creation-list.md). For the lights the **camera never moves**. For the views it may.

### Kit, set up once

- A sturdy tripod, or the camera clamped to a shelf. A camera with manual settings is best. A recent phone with a manual camera app also works.
- A remote or the self timer, so nothing shakes.
- One soft light: an LED panel or a lamp behind a diffuser, colour adjustable from warm (2700 K) to daylight (5000 K).
- One hard light: a small bare LED or a strong torch. This is the raking light.
- A light stand, or a helper's hand.
- Black cloth, about 2 by 3 metres, behind and under the piece.
- A grey card, or a sheet of plain white paper if nothing else.
- A piece of string 1.5 metres long, and tape.

### Setting the stage, about one hour the first time

1. Hang the black cloth on a wall. Hang or stand the piece in front of it, flat to the wall.
2. Put the camera square on to the centre of the piece, far enough back that the piece fills about 80% of the frame. Zoom in rather than stepping close, to keep it flat.
3. Camera on manual: lowest ISO, aperture f/8, white balance fixed at 5000 K (not auto), focus set once and then locked. Shoot RAW if the camera can, plus JPEG.
4. Tape the tripod feet to the floor. Tape a cross on the floor under the piece's centre.
5. Tie the string to the wall hook at the piece's centre. The free end marks where the light goes: always one string length from the centre.
6. Only if the ring will be shot: on the wall or cloth around the piece, stick eight bits of tape like a clock: 12, 1:30, 3, 4:30, 6, 7:30, 9, 10:30. These are the directions the raking light comes from.

### The lights, camera locked, about 20 minutes

Darken the room. Shoot in this order. Do not touch the camera between frames.

| # | Name | Light | Note |
|---|---|---|---|
| 0 | Card | Soft light, daylight colour, front | Hold the grey card in front of the piece. One frame. This sets the colour for all the others |
| 1 | Day | Soft light, daylight colour, from the front left at 45 degrees, with a white board or sheet on the right to fill the shadows | Even and neutral. This is the Front view and the face of the piece everywhere, so take care with it |
| 2 | Evening | Soft light set warm (2700 K), from the lower right, dimmed to about half | Let it be moody. Do not brighten the exposure to compensate |
| 3 | Lit | Light works only. Every lamp off, the room fully dark, the piece switched on | Expose for the piece's own light. Frame 1 is the same piece switched off |

Check on the camera screen that the first and last frames line up exactly. If they do not, the tripod moved, and the set is shot again.

### The ring, optional, about 20 minutes more

For engravings, and for any piece where "Move the light" is wanted. Camera still locked. The hard light at the end of the string, held nearly flat to the wall (about 15 degrees off the surface), from each of the eight clock positions in turn. Same exposure for all eight.

### The views, about 20 minutes

The camera can move now. Hand held is fine.

| View | How |
|---|---|
| Side | From a low three quarter angle, nearly edge on, so the layers read like strata. Hard light from the upper left. Landscape and portrait |
| Close | Three photographs: the grain, the finest detail under the hard light, the signature. Fill the frame |
| Back | Turn the piece round. Soft light. The whole back, straight on |
| Scale | Hang the piece on a plain wall and stand beside it, whole figure, from straight on. A helper or a timer |

### Handing over

Name the files with the piece, the size and the frame, for example `UL-102_90cm_light_day`, `UL-102_90cm_light_evening`, `UL-102_90cm_view_side`, `UL-102_90cm_ring_0430`. Put each piece in its own folder. Upload full size JPEGs through the admin, Files. Keep the RAW files at home.

Claude then checks alignment, sets colour from the card frame, crops the locked frames to the same bounds, cuts the piece out from the black, and publishes. The Day frame becomes the catalogue face, the colour source for the take-apart, the image in the room view and the image in the halls, so one careful frame serves five features.

## Which pieces first

| Order | Piece | Why |
|---|---|---|
| 1 | Doorways Of The Unknown (UL-102), 90 cm | The opening work, so one page is complete |
| 2 | Bodi, Light Codes (LC-100) | The engraving is where moving light is most dramatic. Shoot the ring for this one |
| 3 | Blue Sun, Mandala (MAN-004) | Paint and stones by day and in the evening |
| 4 | Path of the Ordinary (SIG-107) | The deepest relief |
| 5 | Art of Living, Universal Language 32 (UL-100) | A second Universal Language piece, to prove the routine |
| Beside these | Two light works, off and on | They open the Dark Room (C35) |

After these, the lights and views become part of how any new piece is photographed before it leaves the studio.

---

# How the two features meet

- **One shoot feeds both.** The Day frame is the colour of the layer pictures and the frame the take-apart lands on.
- **One order.** On the piece page the order is always: the three words, then the views, then the lights. The same order on every piece, so a collector learns it once.
- **Two labels.** RENDER while the layers are showing, PHOTOGRAPH on everything else, so it is always clear which is which.
- **One link.** The URL carries all of it: `?show=layers`, `?view=side`, `?light=evening`. A collector can send Adrian the exact view they are asking about, and the inquiry keeps it.

## Questions only Adrian can answer

1. What program are the layer files in, and can each layer be exported on its own from one shared artboard?
2. ~~Is the 90 cm Doorways Of The Unknown in the studio now, to photograph?~~ Answered 16 December, then corrected the same morning: "The Doorways piece is in a shop in Canggu. I still own it." It is counted for the stock record, and its photography happens at the shop or after it comes back.
3. ~~Do any Light Codes have more than one layer?~~ Answered 16 December: "Engravings for launch." No Light Code gets a take-apart before launch.
4. Which works carry their own light, and are two of them in the studio to photograph off and on?
