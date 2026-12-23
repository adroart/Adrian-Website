---
layer: plan
status: living
date: 2026-12-16
owner: Adrian
sites: art
supersedes: none
superseded_by: none
---

# Into Form · design book for version 2

> **Status, 16 December 2026:** where this book and Adrian's picks disagree, the picks win: `todo/plans/rebuild/design/picks.md` and `canon/rulings.md` (among them D1 headings in Jost 300 capitals, not serif; P1 existing photographs only; A15 grid lines, no thread).

[Build plan](../../art-experience.md) · [Decisions](../decisions.md) · [Experience](../experience.md) · [Earlier draft](direction.md) · 15 December 2026 · Proposal for Adrian, by Fable as lead designer.

Design leads. Content is made to fit it. Nothing here is approved until Adrian says so. Where this changes the design system in `CLAUDE.md`, the change is a proposal, and `CLAUDE.md` is updated in the same change that ships it. Every generated image this book asks for is a study to react to, never something to import into the public site.

**What Adrian said, and what this book does about it.**

| Adrian, 15 December | Response |
|---|---|
| "Not high tech enough, looks like the same site." | The interface becomes a precise instrument (hairlines, measured rules, tabular data, depth and light that respond). The warm wood stays in the photographs, where it is real. |
| "Needs to look like a massive design studio tackled it." | One idea carried through type, colour, motion and every space, with exact values. |
| "You're throwing out the depth of the plans." | Section 7 maps every design move to D01 to D07, the honesty rules, the stock rules and the locked collector wording. The plan's best sentence, "the strongest technical demonstration is continuity", becomes a signature interaction. |
| "Number one is the design. New types of spaces." | Seventeen spaces, nine of them new, each with its own light, layout and key moment, and a list of what to shoot for it. |
| "Especially the opening." | Four different openings, with prompts, and one recommendation. |

---

## 1. The core concept

**Into Form.** Adrian's own sentence is the design: "Bringing the formless into form." Every work he makes travels the same road. It starts as a line he draws, the line is cut, the cuts are stacked into depth, and light finishes it. Line, layer, light. The site does the same thing in front of you. Everything arrives first as a fine drawn line on darkness, gains depth, and is then lit into the real photographed object.

Three laws a designer can hold:

1. **Line before matter.** Nothing fades in. A work, a headline, a page arrives as its line and becomes solid. The formless state is a hairline in brass. The formed state is the true photograph, with its true pigments.
2. **Depth is the navigation.** The works are stacks of planes, so the site is too. You do not go down a page so much as into it. Type, image and light sit on separate planes. Entering a work passes through its centre.
3. **The interface is the instrument, the work is the offering.** Everything Adrian's hand touched is warm, slow and photographed. Everything the site adds is cool, exact and thin: rules in centimetres, catalogue numbers, layer steps, durations. That split is D02's 70% material warmth and 30% advanced interaction, made visible. The "high tech" is precision, not neon.

**Why it is right for him.** It is literally how the objects are made, so it cannot be mistaken for a template. It gives the laser its place without making the site cold: the precise line is the laser, the warm photograph is the hand. The geometry is exact and the human part is the "splatter" and "the crystal that sits just slightly off", his own words on the current site. It solves an honesty problem as a feature: a piece with one photograph still has a line, so the simplest page still has the signature moment. And it already agrees with the collector journey, whose locked design rules call for "a technical line drawing, outline only, uniform thin stroke" on every ritual screen. The public site and the private ritual finally speak one visual language.

**How it beats the earlier draft.** "A house of light" made darkness and a lamp the idea. Light is one third of the practice. This keeps the lamp but adds the two things that make these objects unlike anyone else's, the drawn line and the physical depth, and it gives the developer a single rule for every transition on the site.

---

## 2. The visual system

### 2.1 Typography

Four roles. Real typefaces. One licensed purchase, three free.

| Role | Typeface | Source | Use | Why |
|---|---|---|---|---|
| Display | **Canela** Thin and Light, with Canela Text Light Italic for quotes | Commercial Type, licensed (web licence needed) | The one monumental line per screen, work titles, space names | Canela was drawn from letters cut in stone. Its strokes flare like a cut edge, with no bracketed serifs. It reads as carved, which is what these objects are. Nothing else on the web says "cut" this quietly |
| Display stand-in | **Instrument Serif** Regular and Italic | Google Fonts, free | Prototypes, and the fallback if the licence is not bought | Closest free match in sharpness at large sizes |
| Reading | **Source Serif 4** variable, optical size axis on | Google Fonts, free | Essays, stories, descriptions, the collector wording | Sturdier than Lora at 16 px on a phone, true italics, optical sizes keep captions crisp |
| Instrument | **Geist** 400 and 500 | Vercel, free (OFL) | Navigation, buttons, filters, form fields. Sentence case | A neutral, exact grotesk. This is the "30%" |
| Data | **Geist Mono** 400 | Vercel, free (OFL) | Catalogue numbers, centimetres, dates, durations, coordinates, layer steps. Uppercase, tabular | Museum label set like a measuring instrument |

Scale (desktop 1440 / phone 390), all sizes in px:

| Token | Desktop | Phone | Face | Leading | Tracking |
|---|---|---|---|---|---|
| `display-xl` | 208 | 72 | Canela Thin | 0.88 | -0.03em |
| `display-l` | 128 | 56 | Canela Thin | 0.92 | -0.025em |
| `display-m` | 72 | 40 | Canela Light | 1.0 | -0.02em |
| `title` | 40 | 30 | Canela Light | 1.1 | -0.01em |
| `quote` | 34 | 24 | Canela Text Light Italic | 1.3 | 0 |
| `body-l` | 20 | 18 | Source Serif 4, opsz 20 | 1.6 | 0 |
| `body` | 17 | 16 | Source Serif 4, opsz 16 | 1.65 | 0 |
| `ui` | 14 | 15 | Geist 500 | 1.2 | 0.01em |
| `data` | 12 | 12 | Geist Mono 400, uppercase | 1.4 | 0.08em |
| `data-s` | 10.5 | 11 | Geist Mono 400, uppercase | 1.4 | 0.1em |

Rules:

- **One monumental line per screen.** Never two.
- **Outline to solid.** The formless is set as outlined type (1 px brass stroke, no fill). The formed is solid bone. In "Bringing the formless into form." the words "the formless" are outlined and "into form." is solid. This device is used once per space at most, for the word that names its transformation.
- **Numbers are proud.** "UL 48", "90 CM", "2024" are set in Data and aligned to the rule, like an engraved plate.
- **Body copy measure** 58 to 68 characters. Reading spaces only.
- No em dashes or en dashes in copy. The middle dot separates inline details. States are words.

### 2.2 Colour

Two grounds, one accent, one light. Values measured for contrast.

| Token | Hex | Role | Contrast |
|---|---|---|---|
| `void` | `#0B0908` | Default ground of the opening, the halls, the Dark Room, the work | |
| `char` | `#15100C` | Raised planes on void: sheets, the tray, the index | |
| `walnut` | `#221912` | Third plane, hover ground, hairline fills | |
| `bone` | `#F1E9DC` | Text on dark. Ground of reading spaces and the engraving cabinet | 16.5:1 on void |
| `linen` | `#F8F4EC` | Lighter paper plane on bone | |
| `ink` | `#1A1410` | Text on bone and linen | 15.1:1 on bone |
| `ash` | `#A89C8C` | Secondary text on dark, Data labels | 7.4:1 on void |
| `smoke` | `#5E5446` | Secondary text on bone | 6.2:1 on bone |
| `brass` | `#C9A064` | The single accent on dark: the line, the current selection, links, focus | 8.2:1 on void |
| `brass-deep` | `#76561F` | The same accent on bone and linen | 5.6:1 on bone |
| `ember` | `#FFB066` | The colour of light itself. Glow and falloff only, never a fill, never text | |
| `kerf` | `#3A2416` | The scorched edge of a laser cut. Hairlines and dividers on bone | |

Rules:

- **Wood is never a colour.** The current flat browns and the dark wood ground behind works are retired. Wood appears only as a photograph of wood. A generated or tiled wood texture behind a real work is a false material and is not used.
- **Pigment belongs to the works.** The Mandala blues, purples and golds appear only inside photographs. No interface element borrows them, so the pieces stay the most colourful thing on any screen (D02: preserve actual pigments).
- **Brass only on what you can act on, or on the line.** This is already the collector rule ("Brass only on the thing you can act on. Everywhere else is espresso and black") extended to the whole site.
- **Dark first, light follows**, again the collector rule. Night is the default for looking. Day (bone) is for reading and for engravings. The visitor's existing Day and Night choice stays, labelled in words.
- No purple washes, no cold blue, no neon (V04, V05, V07 leave lists).

### 2.3 Material and lighting rules

1. **One light per screen.** A single source, from the upper left at about 35 degrees, raking, warm (about 3000 K). Shadows fall down and right on every work on every page, so a hall of works looks like one room.
2. **Works float in the void.** No frame, no card, no rounded corner, no drop shadow from CSS. The only shadow is the real one in the photograph, or a contact shadow rendered from the work's own silhouette at 12% opacity, 40 px blur, offset 0 / 24 px.
3. **Falloff is real.** Light on the ground is a radial falloff of `ember` at 6 to 10% opacity that follows the lamp. Never a linear gradient band.
4. **Hairlines are 1 px** (0.5 px on high density screens), `bone` at 16% on dark, `kerf` at 24% on light. They are the laser.
5. **Square corners everywhere.** Radius 0. The one exception is the brass pill inside the collector ritual, which is locked and stays.
6. **Grain.** A 3% monochrome film grain over dark grounds so large black areas do not band on phones. Off for reduced data.
7. **No glass, no blur panels, no gradients as decoration.**

### 2.4 Grid and spacing

- **Desktop** 1440 design width · 12 columns · 24 px gutters · 48 px margins. Content can run to 1760, then the margins grow.
- **Phone** 390 design width (tested at 360) · 4 columns · 12 px gutters · 20 px margins.
- **Unit** 8 px. Spacing scale: 4, 8, 12, 16, 24, 32, 48, 72, 112, 176.
- **The hang.** A work is placed like a museum hang: one piece, its label to the lower left in Data, air around it. Asymmetric by default: the work sits on columns 5 to 12 or 1 to 8, never dead centre except in the opening and the collector ritual.
- **The rule.** The left edge of every work space carries a thin vertical rule with centimetre ticks in Data. It is scaled to the work on screen, so a 29 cm piece and a 90 cm piece show different rules. It is the site's signature furniture and the thing a visitor will remember as "the measured one".
- **Phone is a sequence of full-height frames**, each a complete thought with one action, in normal document scroll. Nothing is pinned or locked.
- Touch targets 44 px. Focus ring 1 px brass, offset 3 px.

### 2.5 Imagery and photography direction

- **The catalogue face.** Straight on, whole silhouette, cut out to transparency, shot against black with the single raking light. The existing photographs serve today, re-cut onto `void`. Mandalas and Lotus Stands currently have white backdrops (`whiteBackdrop: true` in the manifest) and need cutting out before they can sit in the void.
- **The edge.** A three quarter or edge-on macro of the same piece that shows the stack of layers like strata. This is the photograph nobody has seen and the one that explains the word "multi-dimensional" in a second.
- **The raking set.** Twelve photographs of one work from a locked camera, the lamp moved around the clock face. Blended in the browser so the visitor moves the light. All real, no rendering.
- **Dusk pairs.** For illuminated works, a locked-camera daylight frame and dark frame, plus the native vertical clip. Kept at its native size, never enlarged (production section 14).
- **Hands and face.** Adrian at the bench, natural light, no grading beyond exposure. Film stays in its real aspect with its real duration printed beside it.
- **Human scale.** One real person beside one real work, whole silhouette, real measurements (V02).
- **Never.** Composite collages, sepia washes, generated interiors shown as installations, an invented person, wood wallpaper.
- **Three honest labels**, always in Data beside the image they describe: `PHOTOGRAPH`, `STUDY FROM THE PHOTOGRAPH` (anything derived, such as a depth separation), `3D CONSTRUCTION STUDY` (anything modelled). Room previews read `ROOM STUDY`.

### 2.6 Motion system

| Token | Duration | Easing | Use |
|---|---|---|---|
| `tick` | 120 ms | `cubic-bezier(0.2, 0, 0, 1)` | Hover, focus, toggles |
| `set` | 280 ms | `cubic-bezier(0.2, 0, 0, 1)` | Buttons, filters, list rows |
| `sheet` | 520 ms | `cubic-bezier(0.22, 1, 0.36, 1)` | Sheets, the tray, rows opening in place |
| `passage` | 900 ms | `cubic-bezier(0.65, 0, 0.35, 1)` | Moving between spaces, a work coming forward |
| `draw` | 1600 ms | `cubic-bezier(0.37, 0, 0.63, 1)` | The line drawing itself |
| `develop` | 1200 ms | `cubic-bezier(0.22, 1, 0.36, 1)` | The photograph arriving through the line |
| `scrub` | follows the finger | linear | Sliders, the lamp, dusk, layers |

Principles:

- **Three verbs only: draw, part, light.** A thing is drawn (stroke along a path), parted (planes move on the depth axis), or lit (exposure rises from black). Nothing slides in from the side, bounces, springs or fades without cause.
- **Passage** between spaces: the current plane parts toward the viewer by 4% scale and dims over 400 ms while the next space's hairline frame draws, then its content develops. Built on the View Transitions API with the work photograph as the shared element, so a tile in an index becomes the work on its page without a cut. Fallback is a 200 ms cross-fade.
- **Scroll is never taken.** Depth effects are driven by native scroll position (CSS scroll-driven animation where supported, static otherwise). No scroll jacking, no pinned sections longer than one viewport, no required intro (P02).
- **Everything has a still and a tap.** Each motion has a tap alternative and a final state that is also the server-rendered default. `prefers-reduced-motion` gets the formed state immediately with a 200 ms opacity change.
- **Sound** never plays without a tap. One active player across film, poetry and narration.
- **Budget.** First screen under 600 KB (T10). The line is an inline SVG of a few KB and paints first, so the signature moment is also the loading strategy.

### 2.7 Signature interactions

1. **First line (draw and develop).** Each work has a display drawing: a simplified outline of its main geometry. On arrival the line draws in brass over 1.6 s, then the photograph develops through it over 1.2 s and the line fades to 0. Tap skips to formed. The display drawing is a visual trace made for the screen, approved by Adrian, never the cut file (production section 7: no fabrication paths to browsers). Where no drawing exists yet, the work develops from black without a line.
2. **Part the layers.** A single thumb slider under a work, labelled "Separate the layers", with three steps in words: Drawing · Layers · Finished, and a "Show photograph" link (V03, B3). Level one, available for any photograph, is a shallow depth parallax labelled `STUDY FROM THE PHOTOGRAPH`. Level two, only for works with a verified cut stack, is the pre-rendered exploded sequence labelled `3D CONSTRUCTION STUDY`. The slider is horizontal and never captures vertical scroll.
3. **The lamp.** On desktop the pointer carries the light. On a phone, tilt does, with a drag alternative. Over a work with a raking set, relief and cut edges catch and lose the light. This is real photography blended, so it needs no honesty label beyond `PHOTOGRAPH · 12 LIGHT POSITIONS`. Without a raking set, the lamp only moves the ember falloff on the ground and does not pretend to relight the work.
4. **The rule and 1:1.** Every work shows beside a person of 178 cm at correct proportion. "See at actual size" fills the screen with a region of the piece at its true physical size, which you pan across with a thumb. A phone becomes a window onto the real thing at real scale. Calibration uses a bank card outline; until calibrated the label reads `APPROXIMATE SIZE`. Then "On a 3 m wall" gives the room study (V06, B5).
5. **Dusk.** One dial that takes a work, and the page with it, from daylight to dark to lit. Words under it: Day · Dusk · Night. It scrubs between real matched frames or a real clip. Shown only for works confirmed as illuminated (RV11). Basic Illumination and Curated Light are named in words beside it.
6. **Held.** The plan's own definition of advanced is continuity. When a visitor saves a work, pauses a film on a detail, or chooses a light effect, it is held in a slim tray at the foot of the screen that travels through every space and becomes the inquiry: "I am interested in Doorways Of The Unknown, 90 cm, and the light movement at 0:07." It appears only after the first save, lives on the device (RV04), shows exactly what will be sent, and is never sent silently.

### 2.8 What changes from the current `CLAUDE.md` design system

| Current rule | Proposal | Why |
|---|---|---|
| Fonts are three roles and nothing else: Cormorant Garamond, Lora, Karla | Four roles: Canela (stand-in Instrument Serif), Source Serif 4, Geist, Geist Mono. Token names `--font-display`, `--font-body`, `--font-label` stay and are re-pointed; `--font-tabular` becomes Geist Mono | Cormorant is the single biggest reason version 2 "looks like the same site". It is also thin and low contrast at text sizes. The instrument faces carry the "high tech" without any decoration |
| Palette `paper / wood / stone / bronze` scales | Named tokens in 2.2. `paper` maps to `bone` and `linen`, `bronze` to `brass` and `brass-deep`. The `wood` scale is retired as a UI colour. `stone` maps to `ash` and `smoke` | Flat wood browns compete with photographed wood and make the site read as brown. Dark neutral grounds make the real wood glow |
| Text colour starts at the 600 step | Kept in spirit and made simpler: only `bone` and `ash` are text on dark, only `ink`, `smoke` and `brass-deep` on light, all measured above 5:1 | Same accessibility intent, fewer ways to get it wrong |
| No icons, no badges, no stickers | Kept, and extended: no cards, no rounded corners, no CSS drop shadows | |
| No em dashes · middle dot separator | Kept | |
| Hero ground is dark wood | Retired. Ground is `void` | See 2.3 rule 2 |
| Collector ritual: espresso, brass pill, line drawings | Kept exactly. The ritual inherits only the typefaces, after Adrian sees them on the four locked screens | Locked design, and the source of this book's line language |
| SEO rules | Unchanged. This book adds a naming caution in section 7 about "Wall" and "Grid" | |

The colour contrast test in `npm run test:e2e` and the banned words test (RV08) must be updated in the same change as the tokens.

---

## 3. The site as a set of spaces

Navigation uses plain words: **Works · Light · Spaces · Stories · Atlas · Commission · Adrian**, plus a text **Index** that lists everything. Space names below are titles on the page, not menu puzzles. Every space keeps its existing URL (production section 13). New spaces are marked **New**.

Each space is defined by its light. That is how a visitor knows they have moved.

| # | Space | Light condition | Replaces |
|---|---|---|---|
| 1 | Threshold | Void, one raking lamp | Home |
| 2 | The Collection | Void, even low light | Creations |
| 3 | The Sixty-Four | Void, a field of 64 | Universal Language |
| 4 | The Round Room | Bone, daylight | Mandala |
| 5 | The Engraving Cabinet | Bone, hard raking light | Light Codes |
| 6 | The Nave | Void, one work at a time | Signature Pieces |
| 7 | The Work | Void or bone by the hour | Piece page |
| 8 | After Dark **New** | Total darkness, light from inside the works | Illuminated Works |
| 9 | Walk In **New** | Wide, ambient, architectural | Installations and Spaces (gated) |
| 10 | The Table **New** | Top down, morning window light | Objects, Lotus Stands, tea |
| 11 | Worn **New** | Skin and macro, soft side light | Jewelry |
| 12 | The Bench **New** | Work light, real footage | none today |
| 13 | Line to Light **New** | The process in five stations | none today |
| 14 | The Reading Room | Bone, even | Writings, Poetry |
| 15 | The Conversation | Bone to void | Inquire, commissions |
| 16 | The Resonant Grid | Void, points of ember | Atlas |
| 17 | The Record and the Private Viewing **New form** | Bone, document | `/works/:id`, `/viewing/:token`, collector journey |

### 1 · Threshold (the opening)

See section 4. Whatever opening is chosen, the first viewport always carries one real complete work, its title, and three text routes: **Available originals · Commission a piece · Explore the Atlas** (D01, experience first viewport). "Watch Adrian · [real duration]" appears only when a real film exists. Under the opening, in order: the edge photograph with "These are not decoration. They are portals."; Adrian's face and his line "Art is the experience of listening, bringing what is felt from the whispers into form."; a row of five verified originals; "Every piece begins with a conversation."; the latest entry from The Bench.

### 2 · The Collection (Works)

- **Idea.** A dark print room. All series, one calm index. This is the plan's Grid, with Available as an independent toggle (P01).
- **Key moment.** Tapping a tile does not load a page. The tile comes forward and becomes the work (shared element passage), and Back returns it to its exact place with filters and scroll intact.
- **Layout.** Phone two columns, desktop four on columns 1 to 12, square cells holding the whole silhouette at relative scale within its series. Title in Reading 14 px, then Data: `UL 48 · 90 CM`. A filter row in Geist: **Available** · Series · Size · Light · Region. The count of originals shows only when every item in the result is counted (Q07).
- **Content needed.** Cut-outs on black for the works with white backdrops. Nothing else.

### 3 · The Sixty-Four (Universal Language)

- **Idea.** The 64 works are a system, so show the system. An eight by eight field, numbered 1 to 64, each cell the real work, lit low. It reads like an instrument panel made of wood.
- **Key moment.** The lamp crosses the field and the works under it rise in exposure. Choosing one parts the field around it and it comes forward to the centre with its number in Display XL: "48".
- **Layout.** Desktop: the field on columns 4 to 12, a left column with the title "Universal Language", the series hook in Adrian's words ("There is a language that all of us know. Elemental. Genetic. Interstellar."), and a Data legend. Phone: the field is four columns by sixteen rows in normal scroll, with a sticky two line label of the cell under the thumb. A "By family" control regroups the cells by the existing kinship relationships (shared trigrams), with a hairline joining related works.
- **Rules.** No "oracle" anywhere here (SEO rule). One quiet line at the foot: "The companion deck of the same 64 lives at mandalacodes.com."
- **Content needed.** All 64 photographs exist. A display drawing for each can follow in batches; the field works without them.

### 4 · The Round Room (Mandala)

- **Idea.** "A mandala is not something to look at. It is a place to enter." The one hall on bone, in daylight, because these are hand painted and the pigment needs white light to be true.
- **Key moment.** Scroll moves you toward the centre of one mandala. The photograph scales from whole to the painted centre and the title is set on a circle path around it. At the centre, the words "Each one painted by hand. No two the same."
- **Layout.** One mandala per frame, large, centred low on the bone ground with a real contact shadow, label lower left. A horizontal strip of the 42 as small rounds beneath, like coins in a tray.
- **Content needed.** One macro of brushwork and gemstone setting per featured mandala. Six to start.

### 5 · The Engraving Cabinet (Light Codes)

- **Idea.** Light Codes are engravings, not light works. They are shown as a museum shows prints and plates: flat, pale, in a cabinet of shallow drawers, under hard raking light that makes the burned line stand up.
- **Key moment.** The lamp. Drag it, and the engraved line goes from invisible to deep as the light drops toward the surface. With a twelve photograph raking set this is entirely real.
- **Layout.** Bone ground. Desktop: one plate large on columns 2 to 7, the dream text on columns 9 to 12 in Reading ("After a vivid dream where I spoke a light language and sat in the high council of Ithaca, I awoke with a new style of art. These are anchorings of unseen realms."). Below, the three families as three drawers: Frequency Foundations · Embodied Vibrations · Resonant Formations, each a row of plates at true relative size. Data label: `LASER ETCHED WOOD · 30 CM`.
- **Honesty.** Never say or imply these glow. No ember falloff is used in this space at all.
- **Content needed.** Raking sets for three plates. One macro of the etched line.

### 6 · The Nave (Signature Pieces)

- **Idea.** The largest works get architecture. One work per screen, full height, in the void, approached slowly.
- **Key moment.** Each work enters at human scale beside the 178 cm figure outline, then on scroll comes to full height and the figure leaves. You feel the size before you see the detail.
- **Layout.** Portrait works (Path of the Ordinary, Metamorphosis) on columns 5 to 9 with title in Display L on columns 1 to 4. Landscape works (We Rise) full width. Collected works say so in words, "In a private collection", and offer "Commission a piece inspired by this" (experience table: unique work already collected).
- **Content needed.** Confirmed dimensions for Communion, Metamorphosis and We Rise (the manifest has none; Communion's size field holds care text by mistake). One edge photograph each.

### 7 · The Work

- **Idea.** A museum object record that is alive. The photograph, the rule, the facts, the exact original, one action.
- **Key moment.** The first line, then the work developing, then the rule drawing itself to the work's real centimetres.
- **Layout, desktop.** Work on columns 1 to 7, sticky. Record on columns 9 to 12: title in Title, `UNIVERSAL LANGUAGE · 48`, `LASER CUT WOOD, ACRYLIC · 2024`; size as square text segments "29 cm · 58 cm · 90 cm"; one status line in words; price; **Ask about this original**; "Commission a piece like this". Then, each only when it exists: Separate the layers · See at actual size · On a 3 m wall · Dusk · About this series (film or essay) · More from this family.
- **Layout, phone.** The work up to 78% of the first screen, record beneath, actions as a hairline list. Rows open in place, the same behaviour as the collector piece page, so the two feel related.
- **Status wording**, from V2-1, unchanged: "original available now", "made to order, about N weeks", "reserved", "confirm availability", "in a private collection".
- **Content needed.** Nothing to ship. One edge photograph and one display drawing make it complete.

### 8 · After Dark (Light) · New

- **Idea.** "Art that lives differently after dark." The only space in total blackness, `#000`. No lamp. The works are the only light source and they light the type.
- **Key moment.** You arrive in the dark. One work wakes from within and its glow is what makes the title readable. Then the Dusk dial.
- **Layout.** One native vertical clip at modest size on columns 2 to 5, kept at its real resolution, with its poster and real duration, "Watch the light · 0:11". On columns 7 to 12 two columns of words, no more: **Basic Illumination** "Standard LED strips with preset modes. The piece glows and shifts between colors." and **Curated Light** "Color, transitions, and rhythms programmed by hand for the piece and the room." Below, a technique study on a bone plate, labelled `TECHNIQUE STUDY, NOT A CONSTRUCTION DRAWING`. Projection mapping has its own section and its own label. Action: "Include this effect in my brief", which goes into Held.
- **Content needed.** Adrian's list of works with built-in light (RV11). A day frame, dark frame and one clip for two works. One projection clip with venue and date.

### 9 · Walk In (immersive spaces and installations) · New

- **Idea.** "Some you walk into." The page is wider than the screen. A real panoramic photograph you move along sideways with a drag, with a plan drawing under it showing where you are standing.
- **Key moment.** A dot moves on the plan as you pan the photograph. The plan is a line. The room is the form.
- **Layout.** Full-bleed panorama, 21:9 on desktop, a tall swipeable crop on phone. Under it a credits block in Data: venue · date · Adrian's role · partners. A second section headed **Proposed installations**, drawn only as line drawings on bone, never as photoreal renders, so a proposal can never be mistaken for a built space (D05). Action: "Discuss a space".
- **Content needed.** The strongest documented space (festival stage, tea space, cathedral exhibition), with verified venue, date, role and credits. One is enough to launch. Until then the space stays gated, as today.

### 10 · The Table (Lotus Stands, objects for ritual, tea) · New

- **Idea.** "Some you sit with." A table seen from directly above, in morning window light. Objects are laid on it at true relative size. This is where the tea practice lives.
- **Key moment.** A Lotus Stand lies empty. A hand sets a sphere, a cup or a crystal into it. The object's purpose is explained in one gesture, in a six second real clip.
- **Layout.** Bone ground, a real linen or wood table photographed from above as the hero. Objects in a loose still-life arrangement, not a grid, each with a Data label `LOTUS STAND · MAHOGANY DREAM`. Actual size is the default here, since these fit on a phone screen at 1:1. A short text on the way of tea, with the exit to Teajia.
- **Content needed.** One top-down table still life with six stands in use. One clip of a hand placing an object. A cup and a pot photographed on a stand.

### 11 · Worn (talismans and jewelry) · New

- **Idea.** "Some you wear." Scale on a body, then the object alone. Macro, skin, breath.
- **Key moment.** A pendant at actual size on your phone, lying in the screen like in a palm.
- **Layout.** Split frames: left a worn photograph, right the piece cut out on void with its rule in millimetres. Each photograph links to "Ask about this exact reference" and carries its reference into the inquiry (production section 13: these are photographs, not an item count).
- **Content needed.** Each ring and pendant on a hand or collarbone, plus a cut-out.

### 12 · The Bench (in the studio) · New

- **Idea.** A dated journal of what is on the bench now. It is the reason to come back, and the reason the practice feels alive (D04).
- **Key moment.** A vertical film frame of Adrian, real, with subtitles and its real duration, and beside it the work he is talking about, linked.
- **Layout.** A date in Display L ("15 December 2026") and one lead entry. Filters as words: Watch · Listen · Read. A plain text index of earlier entries with dates in Data. No feed, no auto advance.
- **Content needed.** One imperfect recording to start (the DJI fifteen minute routine in production section 6). No quota.

### 13 · Line to Light (the making) · New

- **Idea.** The concept as a page. Five stations in one vertical walk: **Drawn · Cut · Painted · Assembled · Lit**. Each station is one real photograph or clip and one sentence from Adrian.
- **Key moment.** The same work is carried through all five stations, held in the same position on screen, so the line visibly becomes the object. This is the plan's "drawing to object match, camera steady".
- **Layout.** Station number in Data at left on the rule (`01 DRAWN`), media centred, sentence in Quote. "The geometry is exact. The laser is precise. But we humans embrace the splatter, the imperfect symmetry, the crystal that feels perfect but sits just slightly off."
- **Honesty.** Digital fabrication is shown plainly as fabrication. No cut files are shipped. Any model is labelled.
- **Content needed.** Five locked-camera frames of one Signature Piece through the five stages. This is the shoot that also feeds B3.

### 14 · The Reading Room (Stories, Writings, Poetry)

- **Idea.** Bone ground, book typography, generous measure. The calmest space on the site.
- **Key moment.** An essay opens with one question in Display M and one image, not a banner. In poetry, the stanza being spoken is solid and the rest is outlined type, the outline to solid device used as a reading aid.
- **Layout.** Text on columns 4 to 9. Linked works hang in the right margin at small scale and can be held without leaving the page. One mini-player, dismissible.
- **Content needed.** Nothing new. Answers to the six questions in production section 5 would deepen it.

### 15 · The Conversation (Commission and inquiry)

- **Idea.** "Every piece begins with a conversation." Not a form. One question at a time on a quiet ground, in the same rhythm as the collector's garden of questions.
- **Key moment.** The question "What would you love this piece to hold for you?" alone on the screen in Display M, with a single line to write on. As the visitor answers, a blank line drawing frame beside it gains its first strokes. Formless, into form.
- **Layout.** Two entrances side by side in words: **Start with a feeling** · **Start with a space**. Then the path as five words on a hairline: Conversation · Estimate · Direction · Making · Handover. Whatever is in Held is listed, removable, with "This is what will be sent." Reply expectations stated only once verified.
- **Content needed.** One completed commission told with the client's consent: the request, the first drawing, the finished piece.

### 16 · The Resonant Grid (Atlas)

- **Idea.** Where works live. Three views of one selection, in words: Wall · Globe · Index. The globe is drawn, not rendered: a hairline graticule in brass on void with ember points only for permitted placements. Restraint from V01, no travel arcs, no cold blue.
- **Key moment.** A work selected on the Wall keeps its place as the globe draws itself around it, and a sheet rises with the permitted city, and a separate plain list headed "Available examples".
- **Layout.** View switch top left in Geist, "Available" as a separate toggle top right. Wall begins at gallery distance: one complete work and the edges of its neighbours.
- **Rules.** A light is never stock. People are never coloured by purchase status. An ember at the Bali studio is symbolic. Dream text stays on its own record.
- **Content needed.** None to build. Consent decides what shows.

### 17 · The Record and the Private Viewing

- **The Record** (`/works/:id`, the QR landing, the collector journey). The locked shape and wording govern completely. Design adds only the type and the line. It is set like a provenance document: the piece leading, `UNIVERSAL LANGUAGE 1`, the title, the registered line in words, the hairline rows that open in place, Begin. The four locked screens keep their one line drawing in the upper third and their words exactly. No tray, no navigation, no sales prompt appears inside the ritual.
- **The Private Viewing** (`/viewing/:token`). A small room made for one person. Adrian's note in Reading, up to three works hung in a row at true relative scale on one wall line, why each fits, current status in words, a reply button. Noindex.
- **Content needed.** None.

Smaller surfaces: `/oracle` stays a short directory to mandalacodes, set as a single doorway line. `/welcome` keeps its social shortcut role and opens on the exact work or story that was shared. Account, invoice, privacy and terms take the reading-space styling.

---

## 4. Four openings

All four obey the same contract: one real complete work, its title, three text routes visible at 360 px without scrolling, no automatic sound, no required intro, natural scroll available from the first frame, and a still final state that is also what the server renders.

### A · First Line

- **Idea.** The site performs Adrian's sentence. Darkness, then a single line draws the geometry of one work, and the work becomes real.
- **Desktop first screen.** `void` ground. Top bar in Geist 14: "Adrian Rasmussen" left, "Works · Light · Spaces · Stories · Atlas · Commission · Adrian" right. Doorways Of The Unknown, square, centred slightly right (columns 5 to 11), 620 px, floating, lit from upper left, with its contact shadow. Left of it the vertical centimetre rule marked 0 to 90. Across the full width, passing behind the work, the line in Display XL: "Bringing the formless" outlined in 1 px brass, and on the next line "into form." solid bone. Lower left in Data: `RESONANT ARTIFACTS`, then `DOORWAYS OF THE UNKNOWN · UNIVERSAL LANGUAGE 48 · 90 CM`. Lower right, three text routes in Geist with hairlines under them: Available originals · Commission a piece · Explore the Atlas.
- **Phone first screen.** Bar: name left, "Menu" right. The work at 350 px wide in the upper 55%. The sentence beneath in Display L on three lines, "the formless" outlined. Data label. The three routes stacked as a hairline list, 48 px rows.
- **Motion.** 0 to 1.6 s the display line draws from the centre outward. 1.2 to 2.4 s the photograph develops through it. The headline's solid words fill at the same moment. Tap or scroll completes it at once. Repeat visitors in the same session get the formed state.
- **Why it might win.** It is the concept in three seconds. It ships with existing photographs. It is fast because the line is the first paint. It is unmistakably not the current film hero.
- **Why it might fail.** It needs a display drawing Adrian approves for one work. If the line is weak, the moment is weak. It has no human in the first frame, so the face must arrive in the second.

### B · Strata

- **Idea.** Show what a front photograph cannot: the depth. The opening is the work seen from its edge, a landscape of stacked wood, and you turn it to face you.
- **Desktop first screen.** A full-bleed macro of the edge of Doorways Of The Unknown at a steep three quarter angle, layers running across the screen like strata, shallow focus, on void. The words "These are not decoration." in Display L low on the left, and "They are portals." one line down. The type sits between two layers: the nearest layer of wood crosses in front of the tails of the letters. Data label and the three routes at the foot.
- **Phone first screen.** The same macro, vertical, layers running diagonally. The two sentences in Display M at the lower third. Routes stacked beneath.
- **Motion.** Native scroll turns the work from edge-on to face-on across one screen height, using 36 real turntable photographs, and it comes to rest as the complete work with its title. With no scroll it stays a still.
- **Why it might win.** The most material, the most sensual, and the image nobody else can make. It proves "multi-dimensional" without a word.
- **Why it might fail.** It needs a new shoot before it can exist at all. The first frame is abstract, which risks D01: a new visitor may not know it is a square sculpture they can buy until they scroll.

### C · The Sixty-Four

- **Idea.** Open on the whole system. Sixty-four works in an eight by eight field in the dark, each one found by the light.
- **Desktop first screen.** The field fills columns 5 to 12, each cell 92 px, works dim at 35% exposure. One cell, 48, is fully lit and drawn larger, 2 by 2 cells. Left column: "Universal Language" in Display L, "64 works" in Data, the line "There is a language that all of us know." in Quote, the three routes.
- **Phone first screen.** Four columns, the first six rows visible, 48 lit at double size. Title above, routes pinned as a hairline list under the fold line, visible at 360 px.
- **Motion.** The lamp raises exposure in a soft 240 px radius as it moves. Choosing a cell parts the field and brings the work forward.
- **Why it might win.** It is the most "high tech" at a glance and it shows the size of the life's work immediately.
- **Why it might fail.** It is a grid of tiles, which is what D02 and V04 warn against ("start with a single work", "give one work room to breathe"). It reduces the practice to one series, and the 64 number pulls toward the oracle framing that belongs on mandalacodes. It is a better hall than a front door.

### D · Dusk

- **Idea.** One real room, one real work on a real wall, one real person, and the light of a day passing. The site is the hour.
- **Desktop first screen.** A locked-camera photograph of a room at dusk, a 90 cm work hung on a plain plaster wall, Adrian standing at the right edge looking at it, whole silhouette, for true scale. The room is nearly dark and the piece glows from within. "Art that lives differently after dark." is not used as the headline; the headline is "Bringing the formless into form." in Display L, upper left, lit by the piece. A Dusk dial at the foot with the words Day · Dusk · Night. Routes lower right. "Watch Adrian · [duration]" beside him only if the film exists.
- **Phone first screen.** A vertical crop: the work upper centre, Adrian lower right, the dial and routes on a `char` sheet at the foot.
- **Motion.** The dial, or simply the passage of twelve seconds, takes the room from daylight to night. Page ground and type colour follow.
- **Why it might win.** It has a human, real scale and emotion in the first frame (D04, V02). It sells living with a piece.
- **Why it might fail.** It depends entirely on a shoot of an illuminated work in a real room with matched frames. It is closest in kind to the current photographic hero, so unless the photograph is extraordinary it will read as "the same site". A generated room is not allowed to stand in for it (D05).

### Recommendation

**Open with A, First Line.** It is the only opening that is the idea of the whole site rather than a beautiful picture, it is the most different from what exists, and it can ship now.

Then use the other three where they are strongest instead of losing them:

- **Strata** becomes the second screen of the home page, directly under the opening, with "These are not decoration. They are portals." It becomes the first frame of every work page once edge photographs exist.
- **The Sixty-Four** becomes the Universal Language hall.
- **Dusk** becomes the arrival of After Dark, and the home page's lower "living with it" moment once the shoot is done.

Order on the home page after First Line: Strata · Adrian's face and voice · five verified originals · The Conversation · the latest from The Bench.

---

## 5. Image prompts

For gpt-image or a similar model. Attach the named file from `../revamp-art/` and ask for that exact piece. These renders are design studies. The model will redraw fine carving, so nothing here is ever published.

**Shared block, paste at the start of every prompt:**

> A realistic, flat website screenshot, edge to edge, no device frame, no browser chrome, no hands, no mockup perspective. Designed by a world-class digital design studio for a contemporary artist. Reproduce the attached artwork photograph exactly: same pattern, same colours, same proportions, do not redesign or recolour it. Background colour near black with a warm undertone (#0B0908) unless told otherwise. No wood textured background, no cards, no rounded corners, no drop shadow boxes, no gradients, no icons, no badges, no emoji, no purple, no cold blue, no neon. Typography: very large thin high-contrast display serif with flared, carved-looking strokes (like Canela Thin); small interface text in a clean neutral grotesk (like Geist); tiny uppercase widely spaced monospace for data labels (like Geist Mono). Text colour warm ivory (#F1E9DC). One accent colour only, soft brass (#C9A064), used for hairlines and links. All hairlines 1 px. Render every word exactly as written, correctly spelled, no extra text, no placeholder text, no em dashes.

### A · First Line

**Desktop, 16:10 (2560 × 1600). Attach `UL-102.jpg`.**

> [Shared block] Homepage of an artist's website. Top bar: at left the words "Adrian Rasmussen" in small grotesk; at right a row of small text links "Works · Light · Spaces · Stories · Atlas · Commission · Adrian". The attached square wooden sculpture floats in the black space, placed right of centre, about 60% of the screen height, lit by a single warm lamp from the upper left with a soft real shadow falling down and right. On its left half the sculpture is still unfinished: it dissolves into a fine brass line drawing of the same geometry, thin single-weight outlines only, as if the photograph is developing out of the drawing from left to right. Running the full width of the screen, behind the sculpture, a monumental two line headline in the thin display serif: first line "Bringing the formless" drawn as outline letters only, a 1 px brass stroke with no fill; second line "into form." in solid ivory. To the left of the sculpture a thin vertical ruler with tick marks and tiny monospace numbers "0", "30", "60", "90" and the unit "CM". Bottom left, tiny uppercase monospace on two lines: "RESONANT ARTIFACTS" and "DOORWAYS OF THE UNKNOWN · UNIVERSAL LANGUAGE 48 · 90 CM". Bottom right, three small text links in a row, each with a thin brass underline: "Available originals", "Commission a piece", "Explore the Atlas". Vast calm black negative space. Refined, dramatic, exact.

**Phone, 9:19.5 (1170 × 2532). Attach `UL-102.jpg`.**

> [Shared block] Phone homepage. Top bar: "Adrian Rasmussen" at left, the word "Menu" at right. The attached square wooden sculpture fills most of the width in the upper half, floating on black, warm lamp from upper left; its lower left corner dissolves into a fine brass single-weight line drawing of the same geometry. A thin vertical ruler with ticks at its left edge and the tiny label "90 CM". Below it a large three line headline in thin display serif: "Bringing" solid ivory, "the formless" as brass outline letters with no fill, "into form." solid ivory. Under the headline one line of tiny uppercase monospace: "DOORWAYS OF THE UNKNOWN · UNIVERSAL LANGUAGE 48". At the bottom a list of three full-width text rows separated by 1 px hairlines, left aligned in small grotesk: "Available originals", "Commission a piece", "Explore the Atlas".

### B · Strata

**Desktop, 16:10. Attach `UL-102.jpg`.**

> [Shared block] Homepage. Full-bleed macro photograph of the attached layered wooden sculpture seen from a very low three quarter angle, almost edge-on, so its stacked laser-cut layers of wood read like geological strata running diagonally across the screen, with visible depth between layers, scorched dark cut edges, warm raking light from the upper left, shallow depth of field, the far side falling into black. It must clearly be the same piece as the attached photograph, same motifs and wood tones. Lower left, a large two line headline in thin display serif, ivory: "These are not decoration." and beneath it "They are portals." One foreground layer of wood crosses in front of the tops of a few letters so the type sits between layers. Top bar: "Adrian Rasmussen" left; "Works · Light · Spaces · Stories · Atlas · Commission · Adrian" right. Bottom left tiny monospace: "PHOTOGRAPH · DOORWAYS OF THE UNKNOWN · UNIVERSAL LANGUAGE 48". Bottom right three text links with brass underlines: "Available originals", "Commission a piece", "Explore the Atlas".

**Phone, 9:19.5. Attach `UL-102.jpg`.**

> [Shared block] Phone homepage. Full-bleed vertical macro photograph of the attached layered wooden sculpture from a low three quarter angle, its stacked layers running diagonally from lower left to upper right like strata, warm raking light, shallow focus, black beyond. Same piece as attached. Top bar: "Adrian Rasmussen" left, "Menu" right. In the lower third, headline in thin display serif on two lines: "These are not decoration." and "They are portals." Below, tiny monospace: "DOORWAYS OF THE UNKNOWN · 48". At the bottom three text rows separated by hairlines: "Available originals", "Commission a piece", "Explore the Atlas".

### C · The Sixty-Four

**Desktop, 16:10. Attach `UL-102.jpg`, `UL-100.jpg`, `UL-106.jpg`, `UL-122.jpg`.**

> [Shared block] Homepage. On the right two thirds, a precise grid of eight columns by eight rows of small square wooden relief sculptures in the same style as the attached photographs, evenly spaced with generous black gaps, most of them dim as if in low light. Each cell has a tiny monospace number beneath it, from "1" to "64". One sculpture, the attached Doorways Of The Unknown, is fully lit and twice the size of the others, occupying two by two cells, with the label "48". A soft pool of warm light surrounds it and gently lifts its neighbours. Left third: a large title in thin display serif "Universal Language"; under it tiny monospace "64 WORKS · LASER CUT WOOD, ACRYLIC"; under that an italic serif sentence "There is a language that all of us know."; then three text links stacked with hairlines: "Available originals", "Commission a piece", "Explore the Atlas". Top bar: "Adrian Rasmussen" left; "Works · Light · Spaces · Stories · Atlas · Commission · Adrian" right. It should feel like an instrument panel made of wood.

**Phone, 9:19.5. Attach the same four files.**

> [Shared block] Phone homepage. Top bar "Adrian Rasmussen" and "Menu". Title in thin display serif: "Universal Language". Tiny monospace beneath: "64 WORKS". Then a grid four columns wide and six rows tall of small square wooden relief sculptures in the style of the attached photographs, dim, each with a tiny number beneath. The attached Doorways Of The Unknown is fully lit at double size, two by two cells, labelled "48". At the bottom, three text rows separated by hairlines: "Available originals", "Commission a piece", "Explore the Atlas".

### D · Dusk

**Desktop, 16:10. Attach `UL-100.jpg`.**

> [Shared block] Homepage that is one full-bleed photograph. A quiet real room at dusk, plain hand-finished plaster wall in deep shadow, dark timber floor, no furniture except a low bench. The attached square wooden sculpture hangs on the wall left of centre at about 90 cm wide, and glows softly from within, warm amber light escaping between its layers and washing the plaster around it. At the right edge a man in a white linen shirt stands in three quarter back view looking at it, full figure, for scale, mostly in silhouette. The glow lights the type. Upper left headline in thin display serif, two lines: "Bringing the formless" and "into form." At the bottom centre a thin horizontal dial line with three small words beneath it, "Day · Dusk · Night", the word "Night" underlined in brass. Bottom left tiny monospace: "ROOM STUDY · ART OF LIVING · UNIVERSAL LANGUAGE 32". Bottom right three text links with brass underlines: "Available originals", "Commission a piece", "Explore the Atlas". Top bar as text: "Adrian Rasmussen" left; "Works · Light · Spaces · Stories · Atlas · Commission · Adrian" right. Photographic, natural, not a 3D render.

**Phone, 9:19.5. Attach `UL-100.jpg`.**

> [Shared block] Phone homepage, one full-bleed vertical photograph: a dark plaster wall at dusk with the attached square wooden sculpture hung in the upper centre, glowing warmly from within; a man in a white linen shirt stands at lower right in back view, full figure, in near silhouette, for scale. Top bar "Adrian Rasmussen" and "Menu". Headline over the dark wall in thin display serif, three lines: "Bringing", "the formless", "into form." At the foot a slightly lighter dark panel with a thin dial line and the words "Day · Dusk · Night", "Night" underlined in brass, then three text rows separated by hairlines: "Available originals", "Commission a piece", "Explore the Atlas". Tiny monospace above the panel: "ROOM STUDY".

### Space 1 · The Work

**Desktop, 16:10. Attach `UL-102.jpg`.**

> [Shared block] A single artwork page. Left 58% of the screen: the attached square wooden sculpture, large, floating on black, warm lamp from upper left, real soft shadow. A thin vertical ruler on its left edge with ticks and tiny monospace numbers "0", "30", "60", "90 CM". Right column, top aligned, generous spacing: tiny monospace "UNIVERSAL LANGUAGE · 48"; the title in thin display serif on two lines "Doorways Of" and "The Unknown"; tiny monospace "LASER CUT WOOD, ACRYLIC · 2024"; a row of three square outlined text segments "29 cm", "58 cm", "90 cm" with "90 cm" outlined in brass; a line of small grotesk text "Confirm availability"; the price "$3,000" in the display serif; a full-width outlined rectangular button with the words "Ask about this original"; a text link "Commission a piece like this". Below a hairline, a list of four text rows separated by hairlines: "Separate the layers", "See at actual size", "On a 3 m wall", "About this series". Bottom of the right column: a small outline drawing of a standing person beside a small outline square at correct proportion, with tiny monospace "90 CM · BESIDE A PERSON OF 178 CM". Top bar: "Adrian Rasmussen" left; "Works · Light · Spaces · Stories · Atlas · Commission · Adrian" right, "Works" underlined in brass.

### Space 2 · The Engraving Cabinet (Light Codes)

**Desktop, 16:10. Attach `LC-100.jpg` and `LC-114.jpg`.**

> [Shared block] Override the background: this page is light, warm ivory paper (#F1E9DC) with dark brown-black text (#1A1410) and deep brass (#76561F) hairlines and links. A museum print room page for engravings. Left: the attached pale wooden panel with its laser engraved drawing (Bodi), large, lying flat on the ivory ground, lit by hard raking light from the upper left at a very low angle so the engraved lines show as fine dark grooves with tiny shadows and the wood grain is visible; a real soft contact shadow beneath the panel. A small draggable lamp control drawn only as a thin circle outline on a thin arc line beside the panel, with the tiny monospace label "MOVE THE LIGHT". Right column: tiny monospace "LIGHT CODES · ENGRAVING"; the title "Bodi" in very large thin display serif; tiny monospace "LASER ETCHED WOOD · 30 CM"; a paragraph in a book serif: "After a vivid dream where I spoke a light language and sat in the high council of Ithaca, I awoke with a new style of art. These are anchorings of unseen realms."; a text link "Ask about this original". Along the bottom, a row labelled in tiny monospace "FREQUENCY FOUNDATIONS · EMBODIED VIBRATIONS · RESONANT FORMATIONS" above a row of six small engraved panels in the same style, including the second attached piece, like plates in a shallow drawer. Top bar text in dark: "Adrian Rasmussen" left; "Works · Light · Spaces · Stories · Atlas · Commission · Adrian" right. Nothing glows. These are engravings, not lamps.

### Space 3 · After Dark

**Desktop, 16:10. Attach `UL-100.jpg`.**

> [Shared block] Background pure black. A page about illuminated sculpture. Left: a modest vertical video frame, about one quarter of the screen width, showing the attached square wooden sculpture in a dark room glowing from within, warm amber and soft rose light escaping between its wooden layers, the glow spilling onto the black page around the frame and faintly lighting the nearby text. Under the frame a text link "Watch the light · 0:11" and tiny monospace "PHOTOGRAPH · ART OF LIVING · UNIVERSAL LANGUAGE 32". Right: a very large headline in thin display serif, two lines, "Art that lives differently" and "after dark."; below it two columns of text separated by a vertical hairline. Column one heading in small grotesk "Basic Illumination", body in book serif "Standard LED strips with preset modes. The piece glows and shifts between colors." Column two heading "Curated Light", body "Color, transitions, and rhythms programmed by hand for the piece and the room." Below, a thin horizontal dial with the words "Day · Dusk · Night", "Night" underlined in brass, and a text link "Include this effect in my brief". Top bar: "Adrian Rasmussen" left; "Works · Light · Spaces · Stories · Atlas · Commission · Adrian" right, "Light" underlined in brass. No visible LED strips, no bulbs, no diagrams.

### Space 4 · The Conversation (Commission)

**Desktop, 16:10. Attach `SIG-107.jpg`.**

> [Shared block] A commission page. Left half: on black, the attached tall framed wooden relief sculpture (a stag above a jaguar, layered wood in a dark frame), cut out from its original background, floating, lit by a warm lamp from the upper left, with tiny monospace beneath "PATH OF THE ORDINARY · SIGNATURE PIECE · 47 BY 30 IN". Right half is a warm ivory panel (#F1E9DC) with dark text: tiny monospace "COMMISSION"; a large headline in thin display serif on two lines "Every piece begins" and "with a conversation."; a single large italic serif question "What would you love this piece to hold for you?" with one long thin writing line beneath it and a blinking text cursor at its start; under that, two text choices side by side separated by a middle dot: "Start with a feeling · Start with a space"; near the bottom a single thin horizontal line with five small words evenly spaced along it: "Conversation", "Estimate", "Direction", "Making", "Handover". Bottom right a rectangular outlined button "Begin a conversation". Top bar: "Adrian Rasmussen" left; "Works · Light · Spaces · Stories · Atlas · Commission · Adrian" right. No form boxes, no dropdowns, calm and personal.

### Space 5 · The Resonant Grid (Atlas, Globe view)

**Desktop, 16:10. Attach `UL-102.jpg`.**

> [Shared block] An atlas page. Centre left: a large globe drawn only as fine brass hairlines on black, a wireframe of meridians and parallels with coastlines as thin single-weight outlines, no satellite imagery, no blue, no glow except four or five tiny warm amber points of light scattered on it and one slightly brighter point labelled in tiny monospace "STUDIO · BALI". No arcs or flight lines. Top left, a text switch "Wall · Globe · Index" with "Globe" underlined in brass. Top right a separate text toggle "Available". Right side: a tall dark panel slightly lighter than the background (#15100C) with a square thumbnail of the attached sculpture at the top; tiny monospace "UNIVERSAL LANGUAGE · 48"; title in thin display serif "Doorways Of The Unknown"; a text link "Family · related designs"; a hairline; a small heading in grotesk "Available examples"; one row "90 cm · Confirm availability"; a hairline; a text link "See this work". Bottom left tiny monospace: "THE RESONANT GRID". Top bar: "Adrian Rasmussen" left; "Works · Light · Spaces · Stories · Atlas · Commission · Adrian" right, "Atlas" underlined. Restrained, exact, quiet.

**Two further prompts if a wider set is wanted.** The Round Room: attach `MAN-004.jpg`, ivory ground, the mandala cut out and large with a real contact shadow, title "Blue Sun" set on a circular path around it, tiny monospace "MANDALA · LASER CUT WOOD, ACRYLIC, GEMSTONES · 22 CM", sentence "A mandala is not something to look at. It is a place to enter." The Table: attach `OBJ-001.jpg`, a top-down photograph of a pale linen-covered table in morning window light with the Lotus Stand at actual size holding a tea cup, tiny monospace "LOTUS STAND · BROWN LEAF · ACTUAL SIZE", headline "Some you sit with."

---

## 6. What Adrian should make · shot list

In priority order. The first four unlock the recommended opening and the three strongest spaces. Everything can be shot on the phone and the DJI with one lamp.

| # | Shot | For | Notes |
|---|---|---|---|
| 1 | **Edge series.** Three quarter and edge-on macro of five works (start with Doorways Of The Unknown) | Strata, every work page | Black cloth behind, one lamp upper left |
| 2 | **Turntable.** 36 frames of one work rotating from edge-on to face-on, locked camera | Strata scroll | One work is enough |
| 3 | **Raking sets.** 12 frames each of three Light Codes plates and one Universal Language work, lamp moved around the clock | The lamp, the Engraving Cabinet | Camera must not move |
| 4 | **Display drawings.** Adrian approves a simplified line drawing for the opening work, then for each series lead | First Line | A trace for the screen, never the cut file |
| 5 | **Dusk pairs.** Two illuminated works: daylight frame, dark frame, one 10 second vertical clip each, plus his list of which works have light | After Dark, Dusk | Locked camera, keep vertical |
| 6 | **One film of Adrian speaking**, 60 to 120 seconds, about one decision in one work | Threshold second screen, The Bench | Quiet room, close audio. Imperfect is fine |
| 7 | **Five stations.** One Signature Piece photographed at the same position as drawing, cut sheet, painted layers, assembly, lit | Line to Light, and B3 | Same shoot gives the verified cut stack |
| 8 | **Human scale.** Adrian standing beside one 90 cm work on a plain wall, full figure | The Nave, scale | Real measurements |
| 9 | **The Table.** One top-down still life of six Lotus Stands in use, and a 6 second clip of a hand placing an object | The Table | Morning window light |
| 10 | **Worn.** Each ring and pendant on a body | Worn | Carry the reference into the inquiry |
| 11 | **One space.** The best documented installation as a wide photograph or panorama, with venue, date, role and credits | Walk In | Stays gated until this exists |
| 12 | **Facts.** Dimensions for Communion, Metamorphosis and We Rise. Mandala and Lotus Stand photographs cut out from white | The Nave, The Collection | Data fixes, no shoot |

Written content, short: one sentence in his voice for each of the five stations, and the six answers in production section 5 when he feels like it.

---

## 7. Where the plan constrains the design, and how the design honours it

| Constraint | Source | How the design honours it |
|---|---|---|
| Sell originals and attract commissions, both visible from the first screen | D01 | All four openings carry "Available originals", "Commission a piece" and "Explore the Atlas" in the first viewport at 360 px. Walk In gives architectural work its own evidence and inquiry. No fabrication files reach the browser; the display drawing is a trace |
| Refined, dramatic, contemporary, 70% warmth and 30% interaction, real pigments, one work with room | D02 | Law 3 is that split. Pigment lives only in photographs. One monumental line and one work per screen. The Sixty-Four is rejected as the front door for this reason |
| The Atlas ties originals, connections and dreams | D03 | The Resonant Grid is in the first screen and the main navigation. The work page links to its family. A caretaker reaches their record directly with no shopping in the way |
| Face, voice and continuing practice | D04 | Adrian is the second screen of the home page, and The Bench is a dated space. Film always shows its real frame and real duration. A one-photograph work still has a complete page |
| Explain the physical work honestly | D05 | Three fixed labels in Data. Depth parallax is `STUDY FROM THE PHOTOGRAPH`. Only a verified cut stack earns `3D CONSTRUCTION STUDY`. Proposed installations are line drawings on bone, never photoreal. The lamp relights only with real raking photographs. No generated wood, rooms or people on the public site |
| Phone first, shareable, motion skippable | D06 | Every space is specified as phone frames in normal scroll. Every motion has a tap and a still. The formed state is the server-rendered default, so a shared link opens on its subject without replaying the opening |
| Every physical work is an original | D07 | Vocabulary on every screen is "original" or "original work, edition number". The words reproduction, print and copy never appear |
| Wall, Globe, Grid as views of one selection, Available independent | P01 | Kept. Names are provisional, so two cautions: the view called "Grid" collides with the locked proper name "The Resonant Grid", and "Wall" must never sit beside "art" (RV08). Proposal: **Wall · Globe · Index**. Adrian decides |
| No automatic sound, required intro, floating feature menu or persistent animation | P02 | First Line is 2.4 s, skippable, once per session. The Held tray appears only after a first save, as experience.md already specifies for "Saved" |
| Inquiries first, no checkout, launch flags unchanged | P03 | Every action is an inquiry. No cart or checkout is drawn anywhere. Walk In and other gated routes stay gated until content exists. No `LAUNCH_FLAGS` change is proposed here |
| Stock honesty: availability at the selected size, "Confirm availability" until counted, counts only when verified, a light is never stock | Q02, Q07, RV01, production section 4 | Availability is always a sentence in words. The design never uses light, colour or position to mean available. Ember on the globe means a permitted placement only. Tiles and the tray recheck status on submission |
| Prices stay as published | Q06 | Price is shown on the work page beside the selected size, in the display face, never as a headline on the opening and never inferred from the smallest size |
| Locked collector wording and shape | `collector-screen-wording.md` | Not one word changes. The Record uses the locked rows, "Unlock", "Begin", the four screens verbatim, tap anywhere advances, no skip link. The public site says **caretaker**, never keeper, holder or steward, and **The Resonant Grid** as the proper name. The ritual keeps its brass pill and espresso ground. No sales prompt, tray or site navigation appears inside it. Placement and attribution stay separate, both off by default |
| Dreams and private data | RV09, Q05, production section 8 | Dream text appears only on its own opened record. Nothing private can enter the Held tray, a recommendation or an inquiry. Private Viewing and token pages are noindex |
| Light Codes are engravings | Adrian, 15 December; production section 14 | The Engraving Cabinet is on bone, under raking light, with no ember and the explicit line that nothing glows. Illuminated works live only in After Dark and only when Adrian has listed them (RV11) |
| Universal Language SEO | `CLAUDE.md` | No "oracle" in The Sixty-Four. The hall and its pieces say "multi-dimensional wooden sculpture". Meta descriptions mention the companion deck at mandalacodes.com. The opening avoids any "today's code" device |
| Existing URLs and redirects | production section 13 | Spaces are new designs at existing addresses. `functions/qr/[number].js`, `/works/:id`, `/viewing/:token`, `public/_redirects` and the redirects in `App.tsx` are untouched |
| Performance, share and accessibility tests | T10 to T12 | The line paints first as inline SVG. Heavy media loads on intent. All text pairs measured above 5:1. Reduced motion is designed, not an afterthought |
| Copy rules | `CLAUDE.md` | No em dashes, no en dashes, middle dot separators, states in words, no icons, badges or stickers, the banned phrase about art for walls never appears |

**Open points for Adrian.**

1. Buy the Canela web licence, or ship with Instrument Serif.
2. Which work opens the site. This book assumes Doorways Of The Unknown, 48.
3. Rename the Atlas views to Wall · Globe · Index, or keep Grid.
4. The public name of the Atlas: "Atlas" in navigation with "The Resonant Grid" as the title of the space, as drawn here, or one name for both.
5. Whether the collector ritual takes the new typefaces now or stays on Cormorant until he has seen both.
