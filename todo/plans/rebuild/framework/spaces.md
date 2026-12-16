---
layer: plan
status: living
date: 2026-12-16
owner: Adrian
sites: art
supersedes: none
superseded_by: none
---

# Pages · every page of version 2

[Framework](README.md) · [Features](features.md) · [Structure](structure.md) · [Creation list](creation-list.md)

One section per page. The file is still called spaces.md, but from here on "Spaces" means only the menu word for the halls and rooms (sections 5 and 6). Each section has the same seven parts: purpose, first sight, the parts top to bottom, interactions, content needed, what it grows from in the code, and references. Feature names in **bold** are specified in [features.md](features.md). Content items like C07 point at [creation-list.md](creation-list.md).

Rules that hold on every page:

- Headings are thin, widely spaced capitals. One large heading per screen.
- Dark ground for looking, pale ground for reading and for engravings.
- Works float with no frame, no card and no rounded corner. The only shadow is real.
- States are words. No icons, no badges. No em dashes. The middle dot separates details.
- Every moving part has a still state and a tap. Reduced motion gets the still.
- **A control appears only when its content exists.** A view, a light, a hall, a room type, a menu line: with no real photograph or record behind it, the word is not on the page. Nothing is greyed out, nothing says "coming soon".
- **Every picture says what it is**, with one of three words: PHOTOGRAPH, RENDER, MODELLED ROOM. A real wall is a Photograph. Anything made by a computer or an image model is a Render. The halls are a Modelled room.
- A part with no content is absent, never an empty box. On the v2 preview only, a missing part shows a thin outlined placeholder with the creation list number, so Adrian can see what each shoot unlocks.
- Every public page ends at the **Globe foot**, and the **Thread** runs to it: one brass hairline from the work a page is about to that work's own light on the globe. How the Atlas runs through every page is in [atlas-woven.md](atlas-woven.md) (16 December). *Superseded 16 December 2026, see canon/rulings.md (A15): no Thread; brass grid lines join the artworks on the globe.*

The menu, and where each page sits:

| Menu word | Pages | Sections here |
|---|---|---|
| Atlas | The Atlas in its three views (Wander, See all, Globe), the four series pages, the piece page. Beneath the menu word: All works · The globe · Mandala Codes (link out) | 2, 3, 4, 7, 9 |
| Spaces | The halls (Cabinet, Hall, Nave, Dark Room), In your room, Built spaces | 5, 6 |
| Studio | Coming into form, Journal, Adrian | 8, 13, 14 |
| Commission, set apart | For your space, A piece for you | 10, 11 |

The certificate, viewing, invoice, collector, account and oracle pages stay exactly as they are (section 12).

---

## 1 · Opening

> **Settled 16 December 2026 (Adrian).** The opening is about the artist, not one artwork. It starts with the studio film from today's site (Adrian at the bench, airbrushing, the layers, a finished piece), full bleed with nothing laid over it, because words over art make his name hard to read. His own two lines, "Bringing the formless into form" and "From intimate talismans to immersive spaces. Woven from light, geometry, and intention.", sit in Jost 300 capitals on a solid band beside the film (below it on a phone), with the three ways in. One featured piece (Doorways Of The Unknown) follows on the next screen. Metamorphosis has loose clips, not an edited film, so it is not promised a film screen; it becomes a filmed piece if he shoots for it (creation list). Built in `components/v2/opening/OpeningPage.tsx`.


**URL** `/` · **Grows from** `components/Hero.tsx`, `components/Home.tsx`. The PR 180 `components/v2/Opening.tsx` is dropped.

**Purpose.** Say in five seconds what Adrian makes and that it is physical, layered and made by a person. Give the three routes at once.

*Superseded 16 December 2026, see canon/rulings.md (R1, A15, D4): the settled box above governs. The opening is the studio film first, full bleed with nothing over it, and there is no Thread. The First sight and Parts text below describe the older Doorways-first opening.*

**First sight.** Darkness. A fine gold line draws the geometry of one work. The photograph develops through the line. The heading sits behind it in thin capitals: BRINGING THE FORMLESS INTO FORM. Three text routes are visible without scrolling at 360 px: Available originals · Commission a piece · Explore the Atlas. Once the work has formed, the **Thread** draws from it to a small globe at the lower right (in the foot row on a phone), with one count line in data type: [N] WORKS, and PLACED IN [M] CITIES once a placement is public.

**Parts, top to bottom.**

1. **First Line** stage with the opening work, Doorways Of The Unknown, Universal Language 48 (Adrian's pick of 16 December: "Doorways opens"), its measured rule, its label, the three routes, the thread to the globe.
2. **The parting.** As the visitor scrolls one screen, the same work turns a little and parts into its layers, holds for a breath with three layer names visible, then closes. This is the **Take-apart** in teaser form, driven by the same softened layer pictures. One line under it: "These are not decoration. They are portals." and a text link "See how this piece is built", which opens the piece page on Layers.
3. **In light.** Metamorphosis under Adrian's projection film, full width: a still frame first, "Watch · [real duration]", playing on a tap. Present only when the film is in (C42). Why this piece sits here and not on the first screen is in [opening-candidates.md](opening-candidates.md).
4. **Hands.** A real film frame of Adrian's hands at the bench, with "Watch Adrian · [real duration]". His line: "Art is the experience of listening, bringing what is felt from the whispers into form."
5. **Five originals.** A single spaced row from the collection, each with title, size and status in words. "See all" beside it.
6. **Two doors.** The two commission doors as two tall images side by side (stacked on a phone), with "Every piece begins with a conversation."
7. **From the Journal.** The latest dated entry.
8. **Globe foot.**

**Interactions.** Tap or scroll completes the line at once. The parting follows native scroll through a sticky stage one screen tall, never longer. A returning visitor in the same session gets the formed state.

**Content needed.** Display drawing for the opening work (C09). The layer pictures for the same work (C05 to C08), or the parting is left out and part 2 is a still edge photograph (C17). One hands clip (C23). Stock counts for the five originals (C01). The Metamorphosis projection film (C42).

**References.** R001 (visible making), R003 (pulled apart). State of the art: Apple product pages for a scroll-driven part and reassemble that never traps the page; Active Theory and Resn for the quality bar of a WebGL opening that still shows text routes at once.

---

## 2 · The Atlas · All works

**URL** `/creations`, `?view=wander` or `?view=all`. `?view=globe` is read as `/atlas` (section 9) · **Grows from** `components/Creations.tsx`, `components/GalleryTileCard.tsx`, and the filter logic of PR 180's `components/v2/CollectionGrid.tsx`. `/collection` redirects here.

**Purpose.** The place where all of Adrian's work is found. Three views of the same works on one switch. Wander is for wonder. See all is for finding and for buying. Globe is for seeing that every work is one light in a larger project (section 9). The page heading is THE ATLAS. The browser title stays "All works".

**First sight.** A text switch top left: WANDER · SEE ALL · GLOBE. Top right, a separate text toggle: Available. Arriving from the menu opens Wander. Arriving from "Available originals", or with any filter set, opens See all.

### Wander

**Parts.** A dark floating canvas, hung like a museum, not packed like a board. Works sit in loose constellations by series, each series named once in thin capitals floating near its group. Adrian said the earlier canvas sat too close, so the rule is fixed: the gap between two works is never less than one and a half times the width of the larger one. At arrival the view holds one complete work and the edges of two neighbours.

**Interactions.** Drag to move, pinch or wheel to zoom, with inertia. "See everything" zooms out until all series fit, as small lit shapes with series names. Choosing GLOBE from here is a passage, not a page change: each work shrinks to a point of light and travels to its place on the globe or in the ring around it, and opens again on the way back. Tap a work and it comes forward to fill the screen with title, size and status, plus "Open" and "Back". Opening it is a shared element passage into the piece page. Back restores the exact position and zoom. Arrow keys step to the nearest work. Browser zoom is never disabled.

**Phone.** The same canvas with one finger drag and pinch. A text row at the foot: See everything · See all. The canvas takes the screen below the bar, and the page does not scroll under it, so the foot row always shows the way out. The globe foot for this view lives on See all.

### See all

**Parts.** A filter row in words: Available · Series · Size · Light works · Placed. Placed shows only when at least one caretaker has placed a work. Then the grid, two columns on a phone and four on desktop, whole silhouettes, title and one data line such as UNIVERSAL LANGUAGE 48 · 90 CM. A count ("12 originals") shows only when every result is counted. Then the **Globe foot**.

**Interactions.** Filters live in the URL and survive Back and refresh. Tapping a tile is the same passage as in Wander.

**Content needed.** Cut-outs of the works shot on white, so they can float on the dark ground (C16). Stock counts (C01). Nothing else.

**References.** R004 (canvas zoom and return). State of the art: the infinite canvas of Figma and of museum "explore" views such as the Rijksmuseum's, for zoom that stays legible; Cosmos for calm spacing.

---

## 3 · Series pages

**URLs** `/creations/multidimensional-art/universal-language`, `/mandala`, `/signature-pieces`, `/light-codes` · **Grows from** `components/MultidimensionalArt.tsx`, `components/SubcategoryPage.tsx`, `utils/universalLanguage.ts`.

Four pages, each called by the name of its series and nothing else. They are All works filtered to one series, plus one idea each. The earlier room names are retired, because Cabinet and Nave now name halls (section 6).

- **Universal Language.** The eight by eight field in low light, numbered 1 to 64. "By family" regroups by the existing kinship relationships. Never the word oracle on this page. One quiet line at the foot points to the companion deck at mandalacodes.com, named as Mandala Codes. Each of the 64 numbers links to its piece, and each piece links out to its companion card by number.
- **Mandala.** The one series page on a pale ground in daylight, because the pigment needs white light. "A mandala is not something to look at. It is a place to enter."
- **Signature Pieces.** One work per screen, entering at human scale beside Adrian in a real photograph (C15), or a 178 cm outline until it exists.
- **Light Codes.** The engravings. Section 7.

Each ends with a link into the hall that fits its works (section 6), when that hall exists, a link to its own slice of the globe (`/atlas?series=...`), then the **Globe foot**.

**Content needed.** Confirmed sizes for Communion, Metamorphosis and We Rise (C03).

---

## 4 · The piece page

**URL** `/creations/:slug` with `?size=`, `?show=`, `?view=`, `?light=` · **Grows from** `components/PiecePage.tsx`, `components/PieceConfigurator.tsx`, `components/ZoomableImage.tsx`. The PR 180 `components/v2/WorkPage.tsx` is dropped. Its stock selector `utils/originals.ts` and inquiry link `utils/inquiryLink.ts` are kept and used here.

**Purpose.** The page that sells, by letting a collector understand the object the way they would in the room: its build, its depth under light, its size on a wall, and why it exists.

**First sight.** The work, large, on the dark ground, with the measured rule at its left edge. Under it a three word control: DRAWING · LAYERS · FINISHED, with Finished selected. Title in thin capitals. One data line. On a phone the work takes up to 70% of the first screen and "Ask about this original" is reachable with one thumb scroll.

On a phone, one data line under the title reads the work's place in the Atlas in words (for example IN THE ATLAS · STUDIO, BALI) and jumps to `#atlas`. It is absent when no record says where the work is.

**The three layers, top to bottom.**

### Layer one · the work

1. **The stage and the take-apart.** The work arrives with **First Line**, then rests on the real photograph. The three words DRAWING · LAYERS · FINISHED drive the **Take-apart**: together, separating, open with a caption on each layer in the form "3 of 8 · [Adrian's name for it] · [material] · [thickness]", one layer forward, back together. Scroll drives it on a computer, a slider on a phone, the arrow keys work everywhere, and reduced motion gets five stills. It always ends on the photograph, and "Show photograph" is always there. Label: RENDER. Full spec in [dissection-and-light.md](dissection-and-light.md). **Not every piece has one** (Adrian's pick of 16 December: "Film only for some"). The layer by layer take-apart exists only where Adrian has sent layer files. Some other pieces carry a film or a few frames of the real piece opened up, behind the single word OPENED in the view row, labelled PHOTOGRAPH. Every other piece shows the photograph and no three word control.
2. **Views.** A row of up to five words: FRONT · SIDE · CLOSE · SCALE · BACK.
   - Front. The catalogue face, straight on.
   - Side. The piece from the side at an angle, the layers stacked like strata, the true thickness.
   - Close. A short strip of close photographs, each with one line: the grain, the finest detail, the signature.
   - Scale. The piece beside Adrian, or beside a 178 cm outline until that photograph exists. Then "See at actual size" (**True size**) and "View in your room".
   - Back. The back panel, the hanging fixing, the label or plate.
3. **Light.** A row of up to three words: DAY · EVENING · LIT. This is the **Light study**. Day is even daylight. Evening is one warm lamp in a darkened room, and the page ground dims with it. Lit is the piece's own light switched on in the dark, and exists only for light works. Where a ring of raking frames was shot (engravings first), "Move the light" appears beside the row.

Every word in both rows appears only when its photograph is real. A piece with one photograph shows the stage, that photograph and the size, and neither row. Label on all of them: PHOTOGRAPH.

**Objects and worn pieces use this same page.** A Lotus Stand or other object gains one more view word, IN USE, for a real photograph of it on a table. A talisman or piece of jewelry gains WORN, for a real photograph of it on a body. No separate page types, and again each word only when the photograph exists.

### Layer two · the story

One **Story slot**. It holds one thing: a film, a voice recording over the photograph, or a text. It says in words what it is before the tap: "Watch Adrian · 2:10", "Listen · 1:40", "Read · 3 minutes". If the story belongs to a series, it says so: "Adrian on the Mandalas, shared by all 42". The same recording can sit on every piece of a series. A piece with its own story shows its own first and the series story second. **Adrian's seven written stories fill these slots first** (added 16 December 2026, from `todo/plans/taxonomy/parallel-docs.md` item 8), before anything new is asked of him: [The Universal Language](../../../../content/stories/the-universal-language.md) on every Universal Language piece, [The Mandala Series](../../../../content/stories/the-mandala-series.md) on every mandala, [Light Codes](../../../../content/stories/light-codes.md) on the Light Codes, [How I Create](../../../../content/stories/the-practice-creation.md) on the Studio page and Coming into form, and [Ye Ming Zhu](../../../../content/stories/ye-ming-zhu.md), [The Way of Tea](../../../../content/stories/path-tea.md) and [When Poetry Becomes Sound](../../../../content/stories/when-poetry-becomes-sound.md) on the pieces and pages they speak of. A text story reads "Read · N minutes" from its `readMinutes`.

### Layer three · the details

Set in thin capitals and data type, like an engraved plate.

- Size as square text segments: 29 cm · 58 cm · 90 cm.
- Materials and year.
- Status, one true line: "original available now", "made to order, about N weeks", "reserved", "confirm availability", "in a private collection".
- Price for the selected size. Adrian's published prices stay.
- **Ask about this original** (primary). **View in your room**. "Commission a piece like this".

### The foot · In the Atlas

The piece page keeps its three layers. Its Globe foot grows into a short band headed IN THE ATLAS, at `#atlas`. Each part is absent when it has nothing true to say. Full spec in [atlas-woven.md](atlas-woven.md).

1. **Its light.** The small globe turned to this work, the **Thread** landing on it. *Superseded 16 December 2026, see canon/rulings.md (A15): no Thread.*
2. **Where it lives.** One sentence read from records: at the studio (stock record), placed in these cities (the public feed, only where a caretaker chose it), or hanging in a named public venue (Adrian's list). Never a name, never an address.
3. **What it belongs to.** The line set aside for this in the master wording record, quoted exactly and only with Adrian's yes (C38). Then, when the piece has a permanent record, the quiet link "This original carries a living record" to `/works/:id`. Nothing a caretaker wrote is copied onto this page.
4. **Its kin.** "More from this family", three works, the series page, and for a Universal Language piece its two neighbours by number.
5. **Its companion.** For a Universal Language piece, one line naming the Mandala Codes and one link out to its card by number, showing the domain.
6. "Do you live with one of these?", to the collector way in.

**Interactions.** Changing size changes status, price, the rule, the room view and the inquiry link together. The three rows always come in the same order (take-apart, views, light), so a collector learns it once. On desktop the stage is sticky on the left while the layers scroll on the right. On a phone everything is one column and the three word control sticks under the top bar while layer one is on screen. Saving a piece adds it to **Held**.

**Content needed.** Per hero piece: the layer files when Adrian sends them (C05 to C08), the display drawing (C09), the three lights (C11), the side, close and back views (C12, C17), Adrian beside it (C15), layer names and one sentence each (C28), a story (C20 or C24 or C29), measured depth and weight (C02). For the In the Atlas band: Adrian's yes or his own words (C38), the short lines (C39), any pairing outside the 64 (C40). For a piece with no layer files: a film or frames of it opened up (C41).

**References.** R003, R006, R007 (app grade controls). State of the art: Apple's product pages for the one object, many lenses structure; the Google Arts and Culture "Art Camera" for close looking; Teenage Engineering product pages for exploded views with named parts.

---

## 5 · In your room

**URL** `/room/:slug?size=90+cm` · **New.** Menu: Spaces. Uses `components/v2/workDisplay.ts` for sizes.

**Purpose.** Answer "how big is it really, and what would it do to my wall" honestly.

**First sight.** A real photographed wall, square to the camera, the work hung at its true size. A data label: PHOTOGRAPH · PLACED TO SCALE · 90 CM ON A 3.2 M WALL. Heading: IN YOUR ROOM.

**Parts.**

1. **Room view.** Room types as words, one per real wall. The six to photograph first (C26): Living room · Bedroom · Dining room · Hallway · Office · Lobby. A word appears only when its wall exists, so the row starts short and grows. Size segments. A Day · Evening switch that swaps to the matching wall photograph and the matching light photograph of the piece, shown only for walls shot both ways.
2. **True size.** "See at actual size" fills the screen with a part of the piece at 1:1, panned with a thumb.
3. **On your own wall** (later). On a phone, "Place it on your wall" opens the camera with the piece as a flat picture at true scale. The camera view stays on the device.
4. Actions: Ask about this original · For your space.

**Interactions.** The work can be dragged along the wall. A thin rule shows the distance to the floor and the width of the wall. Changing size re-hangs it.

**Rules.** Every room is a real photographed wall with a measured mark: two bits of tape a known distance apart, or the measured width of the wall, recorded with the photograph. Without a measurement a wall is not used, because the scale would be a guess. A generated room never appears here.

**Content needed.** Six wall photographs with one measured mark each (C26). The cut-out of the piece (C16). The piece's Day and Evening photographs (C11).

**References.** R006. State of the art: the IKEA Place and Artsy "View in room" pattern, done with a real photograph and exact scale.

---

## 6 · Spaces · the halls

**URL** `/gallery`, `/gallery/cabinet`, `/gallery/hall`, `/gallery/nave`, `/gallery/dark-room`, `/gallery/built` · **New.** Menu: Spaces. `components/gallery/GalleryDisplay.tsx` is a different, existing thing (a display mode) and is not changed.

**Purpose.** The feeling of walking in. Works at true relative size on walls, with distance, so scale and presence are felt before anything is read. One hall does not suit a 22 cm mandala and a two metre piece alike, so there are three sizes of the same hall, and a dark one.

**First sight.** You stand at the door of a quiet hall: dark plaster, a pale stone floor, one pool of warm light per work. A text switch above: CABINET · HALL · NAVE · DARK ROOM. `/gallery` opens on the Hall. One line: "Walk in." Label in the corner: MODELLED ROOM.

**The four halls, one set.** All four are the same modelled set (same plaster, same floor, same light, same door), so moving between them reads as walking deeper into one building, not as visiting four designs.

| Hall | For | The room |
|---|---|---|
| Cabinet | Small works, up to about 40 cm | A low, close room. Works hang at eye level and near |
| Hall | Works from about 40 to 100 cm | The long hall, up to twelve works |
| Nave | Large works, above about 100 cm | A tall room, one work per wall, Adrian's figure for scale |
| Dark Room | Light works | The same set with the lights down. Each work is its own light |

The size bounds are a proposal and Adrian can move them (C04). A hall appears in the switch only when works are placed in it. The Dark Room appears only when at least two light works have their Lit photographs (C35).

**Parts of each hall.**

1. **The walk.** You move along a rail, never free roaming. Scroll, drag, or the words Forward · Back move you. The camera eases to face each work in turn and stops at viewing distance.
2. **The label.** At each stop: title, size, status in words, and "Open this piece".
3. **The plan.** A thin line drawing of the hall with a dot where you stand. Tap a place on the plan to go there.
4. **The end wall.** The last stop is the globe, large, as the end of the hall. It is the Globe foot of this page.
5. **In your room.** One line under the halls: "See a piece on a real wall", which opens In your room (section 5) for the work you last faced.

**Built spaces.** `/gallery/built` shows spaces Adrian has really built: installations and commissioned rooms, each a Photograph with venue, date and his role. It is hidden until one is documented (C27): no menu line, no link, and the address returns to `/gallery`. When the first one exists, the link "Built spaces" joins the line under the halls and the Spaces menu.

**Phone.** The same halls and the same rail. Swipe up to walk. On a phone that cannot run it, a hall becomes a horizontal strip of the same works at relative scale on a still of the modelled set, which still reads as a hall. This strip is what Phase 1 built.

**Interactions.** No keyboard walking games, no jump, no free look beyond a few degrees of drift with the pointer or tilt. Arrow keys step stop to stop. Each stop is a real link, so a hall is also a list.

**Content needed.** Nothing new to open the Hall: the set is modelled, and the works are their cut-outs at their measured sizes. Adrian chooses the works and their order (C04). For the Dark Room, the Lit photographs (C35). For Built spaces, one documented space (C27).

**References.** R006. State of the art: the walk-through exhibitions of David Zwirner and Hauser and Wirth online viewing rooms for restraint; Bruno Simon's work for how good motion on a rail can feel.

---

## 7 · Light Codes

**URL** `/creations/multidimensional-art/light-codes` · **Grows from** `components/SubcategoryPage.tsx`.

**Purpose.** Show the Light Codes as what they are: engravings. Adrian confirmed on 16 December: "Engravings for launch". Every Light Code is shown this way at launch, including any built from more than one layer. Plates of pale wood with a burned line. Nothing here glows and nothing says it does.

**First sight.** A pale ground. One plate lying flat under hard raking light, the engraved line standing up in shadow. Heading: LIGHT CODES. Data line: ENGRAVINGS · LASER ETCHED WOOD · 30 CM.

**Parts.**

1. **The plate and the lamp.** One plate, large, with "Move the light" (shown once the ring of raking photographs exists, C11). As the light drops toward the surface, the line goes from faint to deep. This is the **Light study** with a raking ring.
2. **The dream.** Adrian's text: "After a vivid dream where I spoke a light language and sat in the high council of Ithaca, I awoke with a new style of art. These are anchorings of unseen realms."
3. **Three drawers.** Frequency Foundations · Embodied Vibrations · Resonant Formations. Each drawer is a shallow tray of plates at true relative size. Pulling a drawer (tap) slides it open.
4. **The line, close.** One macro strip: the burned groove, the grain crossing it, the edge of the plate.
5. **Globe foot.**

**Interactions.** Drawers open in place. A plate comes forward into its piece page.

**Content needed.** The lights and the raking ring for three plates (C11), one close strip (C12). The engraving has no layer stack, so no Take-apart here. The control on a plate's piece page reads DRAWING · ENGRAVED instead of three steps.

**References.** State of the art: museum print room viewers, and reflectance transformation imaging viewers used for coins and inscriptions, which is where the moving raking light comes from.

---

## 8 · Coming into form

**URL** `/making`, `/making/:entry` · **New.** Menu: Studio. Draws on `components/shared/StoryBody.tsx` and `components/MiniPlayer.tsx`.

**Purpose.** Hands and the making, up close. Adrian's first pick. The name is his own line turned into a page: bringing the formless into form.

**First sight.** A full width close film frame of hands at the bench, real, with its real duration. Heading: COMING INTO FORM.

**Parts.**

1. **Hands.** One close clip, 10 to 20 seconds, silent by default, plays on tap. On a phone it is vertical. With sound on, it is the real sound of the bench (C37).
2. **Five stages.** DRAWN · CUT · PAINTED · ASSEMBLED · LIT. One work carried through all five, held in the same place on screen, so the line visibly becomes the object. Each stage is one real photograph or clip and one sentence from Adrian.
   - Drawn opens with the drawing time lapse (C36): the piece being drawn, sped up.
   - Lit is the finished piece hung and under light. For a light work it is the piece switched on.
   A stage word appears only when its picture exists, so the row can begin with two or three stages.
3. **Take it apart.** The same work's **Take-apart**, full size, with the link "Open this piece". Present only when that work has one.
   After Lit, the **Thread** leaves the bench and ends at the studio ember on the globe, with one link: "Where the works are now". Every light starts here. *Superseded 16 December 2026, see canon/rulings.md (A15): no Thread.*
4. **From the Journal.** The latest bench entries, by date, each a link into the Journal (section 13).
5. **Globe foot.**

**Interactions.** Stages advance with scroll or with the five words. No feed, no auto advance, one active player.

**Content needed.** The five stage frames of one work (C18). The drawing time lapse (C36). Three hands clips (C23). Bench sound (C37). One sentence per stage (C30). One first bench entry (C21).

**References.** R001, R005 (studio film). State of the art: Hermès and Loewe craft films for the dignity of close hands; the Apple "designed by" pages for one object carried through stages.

---

## 9 · The Atlas

**URL** `/atlas` · **Grows from** `components/AtlasPage.tsx`, `components/collector/ResonantGrid.tsx`, `functions/api/atlas.js`.

**Purpose.** The Atlas is where all of Adrian's work is found, and it is the larger project every piece belongs to. This address is its Globe view. It is the same page as section 2 with the switch on GLOBE, not a separate section. The design and the reasons are in [atlas-woven.md](atlas-woven.md).

**First sight.** The switch WANDER · SEE ALL · GLOBE, with GLOBE chosen. The globe itself, live: it turns, and it answers the hand. Smooth warm bronze, with the continents and a fine graticule engraved as gold lines. No raised mountains and no terrain: Adrian found the relief looked scorched, so the body is smooth metal and the only detail is the engraved line. Heading: THE ATLAS. One sentence with true numbers, counting pieces and never people: "[N] works." and, once a placement is public, "[P] placed in [M] cities."

**Parts.**

1. **The globe, with every work on it.** Four kinds of light. Placed: on the surface at a city, where a caretaker chose to place the work. Venue: on the surface, a work Adrian placed in a public venue (C33). Studio: one ember at Bali, labelled STUDIO. Work: every other work, turning slowly in a ring around the globe. A ring light says only that the work exists. Drag to turn, pinch to come closer. Lights gather when far and separate when near.
2. **The sheet.** Tap any light and a sheet rises: the work's photograph, title, series, and "Open this piece". A placed light adds the city. If the caretaker opened more, their words appear on the work's own record, not here.
3. **The list.** The whole catalogue as plain text in the same four groups (Placed by city, In public places, Studio, All works by series), for people who do not want a globe. On a weak phone this is the page.
4. **Available originals.** A separate, plainly headed list. A light never means for sale.
5. **The larger project.** Three short parts in Adrian's own words: what the Atlas is, the Resonant Grid, the Mandala Codes with a link out to mandalacodes.com. Absent until he gives them (C38).
6. **Your piece.** One quiet line for caretakers: "Do you live with one of these?" linking to the collector way in.

**Interactions.** `?work=` opens the globe turned to one work with its sheet raised. `?series=` lights one series and dims the rest. `?city=` accepts only an id from the curated city list. Coming from Wander, the works become the lights.

**Rules.** A light sits on the surface only for a work whose caretaker chose to place it on the grid, at city level, as the locked wording says. A work that sold with placement off stays in the ring, where it says nothing about anyone. Works in public venues that Adrian placed himself can carry a surface light on his say. No name of a caretaker, no price paid and no address appears anywhere, including the sheet and the list. No travel arcs, no colour coding of people.

**Content needed.** None to build. The lights come from the registry and the catalogue. Adrian's words for the larger project (C38). Adrian's list of works in public places with venue and city (C33) and invitations to earlier caretakers (C34) make it grow.

**References.** R007. State of the art: the GitHub home page globe for craft and performance; Stripe's globe for restraint. Ours is metal and engraved, not glowing blue.

### The Globe foot

The foot of every public page. A small version of the same globe, the sentence with the true number, and the link "Explore the Atlas". The **Thread** ends here: on a page about one work the globe is turned to that work's light and the hairline lands on it, and on a page about no single work the line ends at the studio ember. On a piece page the foot grows into the band In the Atlas (section 4). On a phone it is a still image of the globe with live points drawn over it, so it costs almost nothing.

---

## 10 · Commission, two doors

**URL** `/commission` · **New.** Grows from the commission half of `components/Inquire.tsx`.

**Purpose.** Split two very different conversations at the door.

**First sight.** Two tall doors side by side, stacked on a phone. Heading above: EVERY PIECE BEGINS WITH A CONVERSATION.

- Left door: **FOR YOUR SPACE** · "For homes and spaces." Its picture is a large work in a real place of arrival. Adrian's pick of 16 December: the hotel lobby picture made with an image model is for the preview only, and launch needs a real photograph. With no real photograph at launch, the door is its words on the dark ground.
- Right door, over a photograph of Adrian at the bench: **A PIECE FOR YOU** · "For a piece of your own."

Hovering or touching a door brightens it and dims the other. Tapping it opens it: the image parts down the middle and the visitor passes through.

### 10a · For your space

**URL** `/commission/spaces`

**Parts.** 1. A full width photograph of the strongest real space, with venue, date and Adrian's role in data type. 2. Three plain facts: what he makes for spaces, the scale he works at, who he works with (architects, designers, hosts). 3. The kinds of room, as a row of words, each opening one picture: Hotel lobby · Home · Restaurant · Retreat · Office · Ceremony space. A word appears only when it has a picture, and each picture carries its label. 4. The path in five words: CONVERSATION · ESTIMATE · DIRECTION · MAKING · INSTALLATION, followed by one sentence in Adrian's words that a piece made for a space is born into the Atlas (C39). A space becomes a light on the globe only with the host's yes. 5. One question at a time: "Tell me about the space." Then optional wall size, place and timing. 6. "This is what will be sent", then Send. 7. Globe foot.

**Pictures, in order of preference.** A documented built space, labelled PHOTOGRAPH (C27). Then a real photograph of a large work on a real wall. Then, for the mockup round and the preview only, a picture of a piece in a hotel lobby or another room type made with an image model, labelled RENDER ([render-briefs.md](render-briefs.md) F11 and F12). By Adrian's pick of 16 December a Render of a room does not go public at all: it is shown on the v2 preview only, and it never appears under Built spaces or In your room.

**Content needed.** One documented space with venue, date, role and credits (C27). The same record opens Built spaces (section 6).

### 10b · A piece for you

**URL** `/commission/personal`

**Parts.** 1. Adrian at the bench, real film frame, with a short voice or film: what commissioning a piece with him is like. 2. One finished commission told with the client's consent: the request, the first drawing, the finished piece. 3. The path: CONVERSATION · ESTIMATE · DIRECTION · MAKING · HANDOVER, followed by the same sentence about a piece being born into the Atlas (C39). 4. The one question, alone on the screen: "What would you love this piece to hold for you?" This question is where the larger project begins for a commission, so it is asked before anything about size or money. As the visitor writes, an empty drawn frame beside the question gains its first lines. 5. Anything in **Held** listed and removable. "This is what will be sent." 6. Globe foot.

**Content needed.** One commission story with consent (C31). A bench portrait (C22).

**Interactions for both.** One question per screen, a text field, Next and Back, never a wall of form fields. Text and links only. No uploads in the first version. A request is not a reservation, and the page says so.

**References.** State of the art: Typeform's one question rhythm, without its chrome; the appointment flows of high jewellers such as Cartier for tone.

---

## 11 · Ask about this original

**URL** `/inquire?piece=UL-102&size=90+cm&mode=purchase` · **Grows from** `components/Inquire.tsx`. The URL form from PR 180 is kept.

**Purpose.** The buying path while the shop is off.

**Parts.** The piece's photograph, title, size, status and price at the top, read from the URL and rechecked against the stock record. Then name, one contact, and one optional message. Then what happens next in one sentence.

**Content needed.** None.

---

## 12 · Collector pages

**URLs** `/qr/<number>`, `/works/:id`, `/account/*`, `/viewing/:token` · **Code** `functions/qr/[number].js`, `components/WorksPage.tsx`, `components/collector/*`, `components/viewing/Viewing.tsx`.

**Purpose.** The caretaker's house. It already has its design and its words.

**This framework changes nothing here.** The certificate and living record, the unlock, the private viewing, the invoice, the collector way in, the account and the oracle directory stay exactly as they are. The master record is `todo/plans/collector-screen-wording.md`, with its two companions `collector-flow-preview.html` and `collector-flow-chart.html`. The screens are referred to by their names in that record and are not restated:

- 1. The piece page (the QR landing)
- 2. The unlock
- 3. Code confirmed
- 4. The four screens (the pull, the grid, the love, it carries on)
- 5. After Begin (data first, the garden of questions, the light)
- 6. The living page

What version 2 does around them:

- The piece page in this framework (section 4) links to a work's record with one quiet line, and the record links back with its own locked text link.
- The new heading capitals are not applied inside the ritual until Adrian has seen them on the four locked screens and said yes. Until then the ritual keeps its current type, its espresso ground and its brass pill.
- The Atlas globe (section 9) and the globe in the ritual show the same data. The ritual's own globe drawing and its wording stay as locked.
- No menu, tray, Globe foot or sales prompt from version 2 appears inside any ritual screen.
- The private viewing keeps its page. When it is restyled it uses the Journal type and hangs up to three works at true relative size.

**Content needed.** None.

---

## 13 · Journal

**URLs** `/writings`, `/writings/:slug`, `/poetry`, `/poetry/:slug`, and bench entries at `/making/:entry` · Menu: Studio. **Grows from** `components/Writings.tsx`, `components/Poetry.tsx`, `components/PoetryTrack.tsx`, `components/shared/StoryBody.tsx`, `components/MiniPlayer.tsx`.

**Purpose.** Adrian's writing and voice in one calm place. Book typography on a pale ground.

**The one hard rule.** Every existing essay and every existing poem stays at its present address. No slug changes, nothing is merged, nothing is redirected. The Journal is a new front door and a new name over the same pages.

**First sight.** Heading JOURNAL in thin capitals, one lead entry opened by a single question, and three words to filter: Read · Watch · Listen.

- Read. The essays and the poems as text.
- Watch. Films: bench entries, the talks, the time lapse.
- Listen. The spoken poems and voice recordings.

A filter word appears only when there is at least one entry of its kind.

**Parts.** 1. Lead entry. 2. A text index by date, essays, poems and bench entries together. 3. On an essay: the text at a 58 to 68 character measure, with the works it mentions hanging small in the margin, each a link and each holdable. 4. On a poem: the audio player, with the stanza being spoken in solid type and the rest in outline. 5. Globe foot.

**Interactions.** One active player across film, poetry and voice. A mini player follows if the visitor chooses to keep listening.

**Content needed.** Nothing new. Each essay or poem can be attached to works as their story (C29 is only a list of which goes with which).

---

## 14 · Adrian

**URL** `/about` · Menu: Studio. **Grows from** `components/About.tsx`.

**Purpose.** The face and the voice.

**First sight.** A real portrait at the bench, large, with his name in thin capitals and one sentence in his words.

**Parts.** 1. Portrait and sentence. 2. A short film or voice of him, as a **Story slot**. 3. His existing biography text, unchanged, in reading type. 4. The practice in three places as three photographs: the drawing table, the laser, the bench. 5. Where he works: Bali, with the studio ember on a small globe. 6. Two links: Coming into form · Commission. 7. Globe foot.

**Content needed.** One portrait (C22). One film or voice introduction (C20), which also serves the opening.

---

## Parts that wait for content

Nothing here needs a new page. Each is a word or a hall that appears when its content is real.

| Part | Where it appears | Waits for |
|---|---|---|
| Dark Room (light works) | The fourth hall, `/gallery/dark-room`. `/creations/illuminated-works` keeps today's page and gains one link into it | Adrian's list of light works, and each one photographed off and on (C35) |
| Built spaces | `/gallery/built`, hidden until then. Each one is also a venue light on the globe | One documented space (C27) |
| Opened (a piece with no layer files, filmed or photographed opened up) | A view word on the piece page | A film or frames of that piece (C41) |
| In light (Metamorphosis under projection) | The opening, and LIT on its piece page | The projection film (C42) |
| The larger project | A section of the Atlas, Globe view | Adrian's words or his yes (C38) |
| The In the Atlas sentences | The foot of every piece page, the two commission pages | Adrian's approval of the short lines (C39) |
| In use (Lotus Stands, tea objects) | A view word on the piece page | One real photograph of the object on a table |
| Worn (talismans, jewelry) | A view word on the piece page | Each piece photographed on a body |

Until then these works appear in All works like every other, with the standard piece page.
