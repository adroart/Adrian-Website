# Dissection, and Light and material

[Framework](README.md) · [Features](features.md) · [Creation list](creation-list.md) · The deep spec of the two features Adrian asked for on 15 December 2026.

His words: "One of the things I don't see is the piece getting pulled apart and put back together. Using 3D files, I really like that as well. The dissection of the art." and "when we're in a physical art piece, I'm not seeing renders of that or they can understand the different aspects or the lightings."

**Update, 15 December evening (Adrian):** "The 3D portion, I am going to feed you the vector files so don't build that anymore. Just have a placeholder for what it is and know how to do it. You can do some random SVG, you don't have to use my art." So phase 1 ships a placeholder viewer driven by random abstract SVG layers (`components/v2/piece/dissection/`), wired exactly the way the real files will plug in. Nothing below is built from his cut files until he hands them over.

Two decisions up front:

1. **Dissection is real 3D, built from the layer files Adrian already cuts from.** Not a scan, not an artist's impression.
2. **Light is photographed, not rendered.** One fixed rig, eleven frames per piece, blended in the browser.

The split is deliberate. The model shows how the piece is built. The photographs show how it really looks. Each does the job it can do honestly.

---

# Part one · Dissection

## What the visitor sees

The piece page opens on the finished work. Under it are three words: DRAWING · LAYERS · FINISHED.

1. **Drawing.** The photograph gives way to the piece as a fine gold line on the dark ground, the way it began.
2. **Layers.** The line gains thickness and becomes wood. The piece turns about 28 degrees to the side and tips 12 degrees, and its layers slide apart along the depth, back panel first, until the whole stack stands open like the pages of a book seen from the corner. The spread is about 1.2 times the width of the piece. A hairline runs from each layer to its label:

   ```
   05 · THE GATE · MAPLE, PAINTED · 3 MM
   04 · THE VINES · WALNUT · 3 MM
   03 · THE FIELD · BIRCH, GOLD LEAF · 3 MM
   02 · THE DEEP · BIRCH, PAINTED · 6 MM
   01 · THE GROUND · BACK PANEL · 6 MM
   ```

   Those names are placeholders to show the form. The real names, materials and thicknesses are Adrian's (creation list C06 and C28). Touching a layer brings it forward, dims the others, and shows one sentence from him about it.
3. **Finished.** The layers close, back to front, each one landing with a small settle. The piece turns to face the visitor, and the model fades into the real photograph, taken from the same position. It always ends on the photograph. "Show photograph" jumps there at any time.

A tiny label stays on screen while the model is showing: 3D CONSTRUCTION STUDY.

## Phase 1 viewer · how the real files plug in

Built 15 December 2026 in `components/v2/piece/dissection/`. It runs today on random abstract layers and is wired exactly the way Adrian's vector files will arrive.

- **The shape of the data.** `Dissection` takes one `DissectionSet`: a shared `viewBox` and `layers: { id, name, svgPath | url, thicknessMm, material?, note? }[]`, back panel first (`types.ts`). Every layer is drawn in the same viewBox, so they line up the way the layers on one artboard do.
- **Today.** `randomLayers(seed)` makes five to seven abstract layers, seeded by the catalogue id so a piece always gets the same stack, named Layer 1 Back board, Ground, Field and so on. The set carries `placeholder: true`, which shows the label "Placeholder layers, not the real piece". It only renders on the v2 preview.
- **How it moves.** Plain DOM and SVG with CSS 3D transforms, no three.js: each layer is a flat plane, `translateZ` from `offsets.ts` (closed at the true stacked depth from `thicknessMm`, fully parted about 1.2 times the stage width), and the stack turns `rotateX` 12 and `rotateY` -28 degrees as it parts. A horizontal slider drives it, so it never fights vertical scroll. Tapping a layer row brings that layer forward and dims the rest. With reduced motion the layers are a still side by side list.
- **When Adrian's files arrive (C05, C06, C28).** The private SVGs stay off the repo. A build step on Adrian's machine simplifies each outline into a display path (fine curves lose cutting accuracy, alignment holes and hidden joinery removed, units normalised), and writes one entry per layer into `data/v2/experience.ts` under `layers.stack` with the name, material and thickness from the layer sheet. The page then passes `{ viewBox, layers, placeholder: false }` built from that record instead of `randomLayers`. Where a layer should show its real painted face, `url` points at a pre-rendered layer image under `/media/image/work/<id>/<size>/layer-NN` instead of `svgPath`. The label switches to 3D CONSTRUCTION STUDY.
- **Before it goes public.** `layers.approvedOn` must be set (C08). `hasApprovedLayers()` gates it; with no date the three word control stays preview only.
- **Phase 2.** The real time model (GLB) replaces the CSS stack behind the same props and the same slider, and the CSS stack becomes the Still tier.

The light switcher (`components/v2/piece/light/`) is the same kind of stand-in: Morning, Raking, Evening and Gallery apply a filter and a wash to the one existing photograph, labelled as a preview until the photographed light set (C11) exists. When it does, each word cross fades to its real photograph from `light.moods`, and the filters are deleted.

## Desktop

- The stage is sticky and one screen tall. The section behind it is three screens long, and native scroll drives the sequence: the first third draws, the second parts, the last closes.
- This is the one place on the site where a stage stays fixed for more than one screen of scroll. The page is never locked: the scroll bar always moves, "Skip" is visible, and the three words jump to each state.
- While parted, dragging turns the stack up to 40 degrees either way. The pointer carries the lamp, so edges catch the light as it moves.
- Labels sit to the right of the stack with hairline leaders.

## Phone

A phone is where most people will meet this, so it is designed first, not shrunk.

- **The stage is in the normal page, not pinned.** It is the full width and about 70% of the screen height. The page scrolls past it like any image.
- **One thumb slider** sits under the stage with the three words as stops. The slider is horizontal, so it never fights the vertical scroll. It has a gentle magnet at each stop. Tapping a word animates to that stop.
- **Turning.** While parted, a sideways drag on the stage turns the stack up to 25 degrees. An up or down drag still scrolls the page.
- **Labels move below the stage** as a numbered list of rows, 48 px each, because leaders and small labels do not fit beside a stack on a narrow screen. Tapping a row lights that layer in the model and opens its sentence in place. "Next layer" walks through them one by one, which is the best way to use it with one hand.
- **Open.** A text link "Open" takes the stage full screen for free turning and pinch zoom, with "Close" in the corner.
- Tilting the phone moves the light a little, where the phone allows it. This is extra and never needed.

## Three tiers

| Tier | What runs | Weight |
|---|---|---|
| Full | The real model, lit in real time | 1.5 MB phone model, 3 MB desktop model, plus the 3D runtime once |
| Light | 48 pre-rendered frames of the same sequence, scrubbed by the same slider. Layers can still be stepped through, each with a pre-rendered highlight frame | About 1.2 MB |
| Still | Three stills (drawing, parted, photograph) and the layer list | About 300 KB |

Reduced motion gets the Still tier. Nothing loads until the visitor reaches the stage or touches the control. Until then the stage is the photograph.

## What makes it possible · source files

**Recommended path: the cut layers, extruded.** Adrian draws each piece as a stack of vector layers and cuts each one from a sheet. Those files are already a perfect 3D description of the piece. Give each layer its real thickness and the model is the object.

| Source | What exactly | Why |
|---|---|---|
| Layer outlines | One SVG per layer, exported from the files he cuts from, in millimetres, all on the same artboard so they line up | The geometry |
| Layer sheet | A short table: order from back to front, wood or material, sheet thickness in mm, any spacer or air gap, finish | The depth and the labels |
| Finished photograph | Straight on, even light, colour checked. This is the Gallery frame of the light set, so it is shot once for both features | The colour of every visible surface, and the frame the model lands on |
| Layer photographs | Each painted layer lying flat, shot from above, before glue up. Only possible for pieces not yet assembled | The colour of the parts that end up hidden under other layers |
| Grain and edge macros | From the close-up set | The wood on the backs and the burned edge on the sides |

**For a piece that is already assembled**, the hidden parts of each lower layer cannot be photographed. They are filled with that layer's own finish, sampled from where it is visible, over real grain from the macro. That is honest for a labelled study. For every new piece from now on, two extra minutes with a camera before glue up (C07) gives the real thing.

**Why not a 3D scan or photogrammetry.** A scan produces one fused skin. It cannot be pulled apart, because it does not know where one layer ends and the next begins. Thin layers, deep undercuts, dark burned edges and glossy paint are also the four things scanners handle worst. Scanning is the right tool later for objects without layers, such as Lotus Stands and jewelry. It is the wrong tool here.

**Why not an artist's 3D impression.** It would be invented geometry, and the plan's honesty rule forbids implying a construction from a render.

## How the model is built (Claude does this, not Adrian)

1. A script opens Blender without its interface, imports the layer SVGs, closes open curves, fixes holes and duplicates, and extrudes each layer to its thickness from the layer sheet.
2. Layers are stacked with their real gaps. One mesh per layer, named by number.
3. Front faces are textured by projecting the finished photograph straight on, or the layer's own photograph where it exists. Sides get the dark burned edge. Backs get grain.
4. Soft contact shading between layers is baked in for the closed state and fades as the layers part.
5. Export as one GLB with mesh compression and compressed textures, in a phone size and a desktop size. The same scene renders the 48 frames and the three stills for the lower tiers.
6. An overlay check: the closed model at 50% over the finished photograph. If outlines do not match within about one millimetre at full size, the build fails.
7. Adrian looks at the result on his phone and says yes or no (C08). Nothing is published before that.

The first piece will take a day or two to get the script right. After that a piece of the same family takes about an hour.

## Protecting the cut files

The earlier plan said never to ship cut paths or fabrication ready 3D to a browser, and allowed a simplified display mesh if reviewed. This spec follows that.

- The SVG files never leave the private build. They are not in the public repo and not in R2.
- The model that ships is a **display mesh**: outlines simplified so fine curves lose their cutting accuracy, alignment holes and hidden joinery removed, units normalised so the file carries no real dimensions, and a triangle mesh rather than curves.
- For any piece Adrian considers too sensitive, the Full tier is switched off for that piece and everyone gets the pre-rendered frames. One field in the data does it.
- A plain truth for Adrian to weigh: anything shown can be traced by a determined person, including a photograph. The display mesh does not make that meaningfully easier.

## Which pieces first

| Order | Piece | Why |
|---|---|---|
| 1 | Doorways Of The Unknown, Universal Language 48, 90 cm (UL-102) | The opening work. Square and regular, so it is the easiest first model, and its parting also drives the opening |
| 2 | Blue Sun, Mandala (MAN-004) | Round, hand painted, with stones. Shows the hand, and proves the pipeline on a second family |
| 3 | Path of the Ordinary, Signature Piece (SIG-107) | The most dramatic stack and an irregular outline. Third, because it will be the hardest |
| Then | Universal Language in batches of eight | Same construction as number 1, so each is about an hour once the files are exported. The aim is all 64 |
| Never | Light Codes | They are engravings on a plate. Their control is DRAWING · ENGRAVED, and their depth is shown by light, in part two |

These three can be swapped for any piece whose files are tidy. The only hard requirement for number 1 is that Adrian has the complete layer files and the finished piece in the studio to photograph.

## Pieces with no files yet

Every other piece keeps the plain photograph and loses nothing. There is no fake depth effect standing in for the real thing. Where a piece has only a photograph, the three word control is absent.

---

# Part two · Light and material

## The decision: photograph it

Three ways to show a piece under different light were considered.

| Way | Verdict |
|---|---|
| **Photographed.** A locked camera, a light moved to marked positions, a fixed set of frames per piece | **Recommended.** It is the real object, real paint, real shadow. It needs one afternoon to set up and about 40 minutes per piece |
| Rendered from the 3D model | No. Computer lit wood and hand paint look synthetic at exactly the moment a collector is judging the finish. It would also need a label saying it is not a photograph, on the one feature whose point is truth |
| Relightable capture with a dome or a scanner | No, not as a separate job. It needs equipment and software Adrian does not have. But the eight frame ring below is the same idea in its simplest form, and it can be upgraded later with no new shoot |

Rendered light is used in one place only: inside the Dissection, where the whole stage is already labelled a study.

## What the visitor sees

Under the stage on the piece page, a row of four words: MORNING · RAKING · EVENING · GALLERY.

- **Gallery.** Even, neutral light. The catalogue face. This is the default.
- **Morning.** Soft light from one side, as from a window. Gentle shadows show the depth.
- **Raking.** A hard light skimming the surface. Every edge, groove and brush stroke stands up.
- **Evening.** One warm lamp, low, in a darkened room. The piece as it will look at night at home.

Choosing a word cross fades the photograph over half a second. The page ground follows: Evening dims the whole page, Gallery lifts it. Beside the words, "Move the light" opens the lamp: a small ring around the piece with eight positions. Dragging round the ring, or moving the pointer on desktop, moves the light between the eight real photographs. The shadow visibly swings around every layer. Label: PHOTOGRAPH · 8 LIGHT POSITIONS.

The four moods are made with studio lights, not the real sun, so the feature is introduced with the line "Photographed under four lights" and never claims a time of day.

Below the light, the **close-ups**: a strip of five photographs, each with a short line.

| Close-up | Shows |
|---|---|
| Grain | The wood itself, close enough to see the figure |
| Edge | The piece from the side at an angle, the layers stacked like strata, the true thickness |
| Detail | The finest cut or engraved or painted part under raking light |
| The back | The back panel, the hanging fixing, any label or plate |
| The signature | Wherever he signs or marks it |

For Light Codes the Detail close-up is the engraved line under raking light, and it leads the strip.

## Phone

- The four words fit one row at 360 px. The photograph is full width. Only the chosen mood is loaded.
- "Move the light" on a phone is a drag around a ring drawn over the lower part of the photograph, with the eight positions as soft stops. A drag along the ring never scrolls the page. Lifting the finger leaves the light where it is.
- Close-ups are a sideways swipe strip with snap. Tap for pinch zoom.

## How the lamp works

The eight ring frames are aligned and stacked. The lamp angle picks the nearest frame, and moving between two positions is a quick 150 ms dissolve, not a held half blend, so there are never two shadows at once. It feels like a light with eight detents.

**Later upgrade, no reshoot.** For Light Codes plates, which are flat with a shallow engraved line, the same eight frames can be processed once into a surface map, so the lamp moves continuously and can also be lowered toward the surface. Deeply layered works keep the eight positions, because real cast shadows between layers cannot be computed from a surface map.

## The capture recipe · for the workshop

This is written so Adrian can do it alone. The whole point is that the **camera never moves** during one piece.

### Kit, set up once

- A sturdy tripod, or the camera clamped to a shelf. A camera with manual settings is best. A recent phone with a manual camera app also works.
- A remote or the self timer, so nothing shakes.
- One soft light: an LED panel or a lamp behind a diffuser, colour adjustable from warm (2700 K) to daylight (5000 K).
- One hard light: a small bare LED or a strong torch. This is the raking light.
- A light stand, or a helper's hand.
- Black cloth, about 2 by 3 metres, behind and under the piece.
- A grey card, or a sheet of plain white paper if nothing else.
- A piece of string 1.5 metres long, and tape.

### Setting the stage, about two hours the first time

1. Hang the black cloth on a wall. Hang or stand the piece in front of it, flat to the wall.
2. Put the camera square on to the centre of the piece, far enough back that the piece fills about 80% of the frame. Zoom in rather than stepping close, to keep it flat.
3. Camera on manual: lowest ISO, aperture f/8, white balance fixed at 5000 K (not auto), focus set once and then locked. Shoot RAW if the camera can, plus JPEG.
4. Tape the tripod feet to the floor. Tape a cross on the floor under the piece's centre.
5. Tie the string to the wall hook at the piece's centre. The free end marks where the light goes: always one string length from the centre.
6. On the wall or cloth around the piece, stick eight bits of tape like a clock: 12, 1:30, 3, 4:30, 6, 7:30, 9, 10:30. These are the directions the raking light comes from.

### The eleven frames, about 40 minutes per piece

Darken the room. Shoot in this order. Do not touch the camera between frames.

| # | Name | Light | Note |
|---|---|---|---|
| 0 | Card | Soft light, daylight colour, front | Hold the grey card in front of the piece. One frame. This sets the colour for all the others |
| 1 | Gallery | Soft light, daylight colour, from the front left at 45 degrees, with a white board or sheet on the right to fill the shadows | Even and neutral. This is also the photograph the 3D model is built on, so take care with it |
| 2 | Morning | Soft light, daylight colour, from the left side, a little above the centre, no fill board | Gentle side shadows |
| 3 | Evening | Soft light set warm (2700 K), from the lower right, dimmed to about half | Let it be moody. Do not brighten the exposure to compensate |
| 4 to 11 | Ring | The hard light, at the end of the string, held nearly flat to the wall (about 15 degrees off the surface), from each of the eight clock positions in turn | Same exposure for all eight. The 10:30 frame is the one shown as "Raking" |

If the piece has light inside it, add one more with the room fully dark and only the piece lit (C35).

Check on the camera screen that frame 1 and frame 11 line up exactly. If they do not, the tripod moved, and the set is shot again.

### The five close-ups, about 20 minutes per piece

Hand held is fine. Use the soft light for grain, the back and the signature. Use the hard raking light for the edge and the detail. Fill the frame. One or two of each and pick the best.

### Handing over

Name the files with the piece, the size and the frame, for example `UL-102_90cm_light_01_gallery`, `UL-102_90cm_ring_0430`, `UL-102_90cm_close_edge`. Put each piece in its own folder. Upload full size JPEGs through Studio, Files. Keep the RAW files at home.

Claude then checks alignment, sets colour from the card frame, crops all eleven to the same bounds, cuts the piece out from the black, and publishes. The Gallery frame becomes the catalogue face, the texture of the 3D model, the image in the room view and the image in the hall, so one careful frame serves five features.

## Which pieces first

| Order | Piece | Why |
|---|---|---|
| 1 | Doorways Of The Unknown (UL-102), 90 cm | Same piece as the first Dissection, so one page is complete |
| 2 | Bodi, Light Codes (LC-100) | The engraving is where moving light is most dramatic, and it proves the cabinet |
| 3 | Blue Sun, Mandala (MAN-004) | Paint and stones under four lights |
| 4 | Path of the Ordinary (SIG-107) | The deepest relief |
| 5 | Art of Living, Universal Language 32 (UL-100) | A second Universal Language piece, to prove the batch routine |

After these five, the light set becomes part of how any new piece is photographed before it leaves the studio.

---

# How the two features meet

- **One shoot feeds both.** The Gallery frame is the texture and the landing frame of the model. The grain and edge close-ups texture its backs and sides.
- **One control row.** On the piece page the order is always: the three words, then the four lights, then the close-ups. The same order on every piece, so a collector learns it once.
- **One lamp.** In the Layers state the lamp moves the model's light. In the Finished state the same gesture moves between the real photographs. The label changes from 3D CONSTRUCTION STUDY to PHOTOGRAPH · 8 LIGHT POSITIONS so it is always clear which is which.
- **One link.** The URL carries both: `?show=layers` and `?light=raking`. A collector can send Adrian the exact view they are asking about, and the inquiry keeps it.

## Questions only Adrian can answer

1. What program are the layer files in, and can each layer be exported as its own SVG in millimetres?
2. Is the 90 cm Doorways Of The Unknown in the studio now, to photograph? If not, which finished Universal Language piece is?
3. Do any Light Codes have more than one layer? If so, they can have a Dissection after all.
4. Is he comfortable with a simplified display mesh in the browser for every piece, or should some pieces be frames only?
