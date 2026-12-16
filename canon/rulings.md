---
layer: rulings
status: ruled
date: 2026-12-16
owner: Adrian
sites: both
supersedes: todo/plans/rulings.md
superseded_by: none
---

# Adrian's standing rulings

One register of the decisions Adrian has made himself, across this repo and the companion `adroart/mandalacodes` (marked MC). It points at where each was made. It does not replace the sources: the locked collector words stay in [collector-screen-wording.md](../todo/plans/collector-screen-wording.md) and are never paraphrased here.

**Rules for this file.**

1. A ruling is Adrian's own decision: his words, his pick on a board, or his yes to a named option. An agent's recommendation is not a ruling until he says yes.
2. A new ruling goes in this file in the same change that records it anywhere else. A change that contradicts a row here is wrong unless it also moves that row to Superseded with his words and the date.
3. A later default, placeholder, "tunable", "recommendation" or review proposal never overrides a row. If one disagrees, fix it or ask him.
4. Where his words are long, the row quotes the shortest true part and points at the source.

Audited 16 December 2026 against `v2` (Adrian-Website) and `main` (mandalacodes). Conflicts found are listed at the end under Open conflicts.

Short names: WORDING = `todo/plans/collector-screen-wording.md` · JOURNEY = `todo/plans/the-collector-journey.md` · GRID = `canon/system/grid.md` · PICKS = `todo/plans/rebuild/design/picks.md` · DECISIONS = `todo/plans/rebuild/decisions.md` · MC-ATLAS = mandalacodes `todo/plans/atlas-interface-redesign.md` · MC-LEGACY = mandalacodes `todo/plans/living-art-legacy.md` · MC-THINK = mandalacodes `THINKING.md`.

## Grid and caretakers

| # | Rule | His words | Date | Source | Enforced |
|---|---|---|---|---|---|
| G1 | The dot's size is the piece: its physical size and its catalogue cost. Never what a caretaker paid | "the size of the piece and the cost of the piece determines the size of the dot" | 2026-12-16 | GRID:25, JOURNEY:268 | `utils/resonantGrid.ts`, `functions/api/_lib/collectorField.js`, tests/collector-field.test.ts. Not on MC |
| G2 | The dot's glow is how much the caretaker interacts with and feeds the piece | "The brightness of the glow is determined by how much someone interacts with the piece. And feeds it." | 2026-12-16 (first 2026-08-09) | GRID:26, WORDING:407, WORDING:504 | `utils/resonantGrid.ts` `feedingActs`: the dream placed, the dream shared, the yearly rituals; never letters (fixed 16 December). tests/collector-field.test.ts, tests/rulings-guard.test.ts. Not on MC |
| G3 | Nobody is behind: continuous, soft capped, no tiers, counts or ranking | "the person should never feel less than others that glow brighter" | 2026-08-10 | WORDING:779, GRID:27 | `GRID_GLOW_STEPS` |
| G4 | Growth has two axes that never combine: years held deepen the ground, what is placed brightens the light | Adrian's test: "could two caretakers compare pieces and one feel behind? If yes, it is a level, and it is wrong." | 2026-08-10 | WORDING:782 to 799 | Letters and years held no longer feed the glow; tests/rulings-guard.test.ts |
| G5 | Glow cannot be farmed: never visits, clicks or word count | "a definition that cannot be farmed" | 2026-08 | JOURNEY:274 | `feedingActs` |
| G6 | Unregistered works rest as a dim ember at the studio in Bali from the day they are made, with nothing attached | "The moment that piece is created, regardless of if it's owned or not, it should be on the map somewhere" | 2026-12-02 | MC-THINK:262 to 266 | MC globe. v2 studio at `GRID_EMBER_GLOW` (fixed 16 December), tests/v2-globe-network.test.ts, tests/rulings-guard.test.ts |
| G7 | The word is caretaker. Not holder, not keeper, not steward | LOCKED, "confirmed" | 2026-08-09 | WORDING:363 | tests/rulings-guard.test.ts (visible text in `components/v2`, `components/collector`). MC screens still open, conflict 4 |
| G8 | The living artwork is named the Resonant Grid | LOCKED | 2026-08-09 | WORDING:366 | Collector copy |
| G9 | First registration gives a permanent number in claim order across all series, shown as "You are Light 47" | Locked headline. Scope "all pieces, all series" | 2026-06-10, 2026-08-09 | MC-LEGACY:568, WORDING section 3 | Claim ordinals table. MC wording differs, conflict 5 |
| G10 | One page, ever: the piece page is home, dressed by who is looking | "We don't need two different home places." | 2026-08-09 | WORDING:509 | Collector piece page |
| G11 | The code is for claiming and passing only, and otherwise sleeps | "We want people to keep that key really safe." | 2026-08-09 | WORDING:397 | Bind and passing endpoints |
| G12 | Data first, story later. Registration is all or nothing; the garden never gates it | "If you don't complete registration, it's not registered. It doesn't mean you have to answer questions." | 2026-08-09, 2026-08-10 | WORDING:402, WORDING:966 | Gathering flow |
| G13 | The writing is a garden of chosen questions, never a blank page | Structural rule, LOCKED | 2026-08-09 | WORDING:405 | Many answers per piece, each under its question, in `collector_garden_answers` (migration 056), `utils/gardenQuestions.ts`, tests/collector-garden.test.ts. The questions are still his to write; eight placeholders stand in |
| G14 | No setup screen ever scrolls | "If a screen would scroll, it splits." | 2026-08-09 | WORDING:411 | collector walk |
| G15 | The invitation is the page itself. No line asks, no counts, bars, streaks, badges or "x of y" | "You feel something with your love, not because it wants something from you." | 2026-08-10 | WORDING:769 to 779 | Not enforced |
| G16 | The dream leads the page; placing it is the choice to show it; it changes once a year | "a line anyone can edit at any time carries no weight" | 2026-08-10 | WORDING:816 to 829 | collectorDreams.js, yearly ritual |
| G17 | Three homes for anything placed: Let it shine, Keep it with the piece, Seal it. Once it shines it stays shining | Locked names | 2026-08-10 | WORDING:982 to 996 | `functions/api/_lib/collectorDreams.js:547`. See conflict 13 |
| G18 | No approval step before a dream shows. Adrian tends after, never edits | "an approval step demotes the project" | 2026-07-04 | MC-LEGACY:662, JOURNEY:284, WORDING:561 | DECISIONS R09 rewritten 16 December; tests/rulings-guard.test.ts |
| G19 | The caretaker is the one approver of what shines from their piece; family words pass through once | Adrian, same day | 2026-08-09 | WORDING:558 | Contributors flow |
| G20 | No visible support counts, ever | "the fastest path to becoming social media for prayers" | 2026-06 | JOURNEY:285, JOURNEY:373 | Not enforced |
| G21 | The code alone never moves a piece. A held claim writes to the caretaker; thirty silent days pass it; only a refusal reaches Adrian | Second walk ruling | 2026-08-20 | WORDING:1133 | tests/claim-silence.test.ts |
| G22 | A passing by email waits for the receiver to accept, expires at 30 days, and can be stopped | Second walk ruling | 2026-08-20 | WORDING:1127 | tests/caretaker-passing.test.ts, tests/passing-rules.test.ts |
| G23 | At a handoff the previous caretaker decides whether private entries travel, and may decide later | "the previous owner who sells it gets to decide if it comes with it" | 2026-11-19 | WORDING:1173 | Private record permissions |
| G24 | Plates are never replaced. One number, forever | Second walk ruling | 2026-08-20 | WORDING:1122 | Plate registry |
| G25 | The piece page centre is a glowing dot made of the caretaker's interactions | "the dot is your interactions with the art" | 2026-08-20 | WORDING:1115 | `components/collector/PiecePage.tsx` |
| G26 | Season, hour and birthday month tint the ground only. Brass never shifts | "Brass means you can act on this" | 2026-08-10 | WORDING:811 | Not enforced |
| G27 | One account across both sites | "it makes people have an easy time ordering as well" | 2026-08-10 | WORDING:972 | Better Auth, shared D1 |
| G28 | The registry on this site is the one ownership record; Mandala Codes reads, never writes | Ratified, reversing Decision A | 2026-08-09 | JOURNEY:48, MC-LEGACY:18 | MC writes frozen |
| G29 | Kin, "your codes" and kin letters are for the 64 only. A painting has no trigram | "ratified permanently" | 2026-06-10 | MC-LEGACY:183 | `functions/api/_lib/collectorLetters.js` |
| G30 | Many lights in one place orbit that one point: a slow spiral of dots around the single place, so you see many together and they are clearly at one place, never spread onto other map points and never merged into one dot | "When there are many dots in one place, You don't spread it out there... have like a spiraling orbiting dot so you could see many of them together in one place, but no, it's in one point, not in the other map points. This needs to be clear." | 2026-12-16 | Adrian in thread, 03:26 | v2: one light per work (`globe/lights.ts`), crowds gathered at their busiest real place and spiralled (`components/v2/foundation/globe/cluster.ts`, renderer), tests/v2-globe-network.test.ts. MC still grows one cluster marker |
| G31 | Zooming in deeper reveals where the lights actually sit, for example around the island | "when you zoom in, deeper you can start to see where they move around the island" (message ended mid-sentence) | 2026-12-16 | Adrian in thread, 03:26 | v2 Atlas: wheel, pinch, keys and Closer/Further zoom to 60 times; a tap on a gathered place flies to it; clusters are measured in screen pixels so they part into their cities as you go deeper, and a city never parts further (A2). tests/v2-globe-network.test.ts |
| G32 | The grid is more than the floating earth: a wall of the dreams beside the art pieces is part of the experience | "Getting to see all the dreams from a wall and the art pieces is not just the experience of the earth floating around." | 2026-12-16 | Adrian in thread, 03:26 | v2 Atlas: the dream board under the globe, built on his own Mandala Codes wall (every piece a card in rows and columns, filter by kind with the others dropping away, sort, stand near or far, a record that grows in place with dream and art faces, signature, garden answers, words that scatter and gather; built beyond it: connected pieces with readable reasons lit on the board, and word threads that gather every piece sharing a word). `components/v2/atlas/DreamBoard.tsx`, `useDreamBoard.ts`, `GatherWords.tsx`, `utils/dreamBoard.ts`, fed by `/api/atlas/dreams` (`functions/api/_lib/dreamsWall.js`). tests/dream-board.test.ts, tests/dream-board.v2.ts, tests/collector-garden.test.ts. Look is a placeholder for his taste |
| G33 | Build on the Resonant Grid work already made (Mandala Codes Atlas, collector registry, ceremony); never delete it to start over | "The resonant grid I already developed a bunch as well, so don't delete everything." | 2026-12-16 | Adrian in thread, 03:26 | Process rule |
| G34 | Adrian already built a dream board (on Mandala Codes). Its range of information, and the way people put in their dreams and their details, is the standard to keep and improve. A dream on this site is never reduced to one line or one field | "I already built a dream board. Take a look at it... My dream board is very diverse... the level of information and data, as well as how people put in their dreams and their information, is very important to me." | 2026-12-16 | Thread message, 04:16 UTC 16 December 2026 | Dreams wall thread |
| G35 | Spreading the dream is shown as words bursting apart and coming back together, so people understand what it is; not only a light travelling | "it should... be like Web 3.0 words kind of exploding and coming back together so people understand what it is" | 2026-12-16 | Thread message, 04:16 UTC 16 December 2026 | v2 Atlas dream board: an opened dream's words scatter and gather (`components/v2/atlas/GatherWords.tsx`). "Feed the fire" on the v2 Atlas: shining dreams drift into one shared fire and offered words burst, gather and pour in (machinery `utils/dreamFire.ts`, drawing `components/v2/atlas/DreamFire.tsx`, looks fire, galaxy and seed for Adrian to pick; Adrian 16 Dec: "like feeding a galactic fire") |
| G36 | In the garden and in pinning, the pieces are visibly interconnected to each other. No random tendrils coming off them | "the pieces are interconnected to each other. It doesn't look like random tendrils coming off of them" | 2026-12-16 | Thread message, 04:16 UTC 16 December 2026 | v2 Atlas dream board: connected pieces with a readable reason each (shared words, same place, same family), lit on the board (`kinOf` in `utils/dreamBoard.ts`); garden and pinning views still to come |
| G37 | Each dot is a glow: brightest at the centre, fading out. How far it fades is the piece's size (G1); how bright it is comes from feeding (G2), which has several levels, fed through the connection Adrian built (Mandala Codes) | "The dots should be more glows... gradiated from the center being the brightest and then fading off. Sizes are the size of the piece to fade off. And the brightness has to do with feeding it. There's multiple levels of feeding it... How you feed it is through the app that I've created. It's not really an app, but it's a connection." | 2026-12-16 | Thread message, 04:16 UTC 16 December 2026 | Mechanics thread |
| G38 | Past caretakers come in through an email or a link they click. They add their own piece (most will be new to the site, not cards already in the store), and it guides them through registering it, why to do it, and how to see their dreams | "This will be an email or a link that they can click. They'll have to put their own piece into there and it will guide them through the onboarding process... most likely won't be one of these squares that are in the store already." | 2026-12-16 | Blueprint note, 05:27 UTC 16 December 2026 | Past caretakers build (blueprint card "door") |
| G39 | Spreading a dream is feeding a galactic fire: people put their words and dreams into a fire of consciousness and share it with the community. It is graphical, 3D and engaging, and it must look great on a phone | "It's like feeding a galactic fire... This could be more of a graphical 3D engagement that looks great on phone" | 2026-12-16 | Blueprint note, 05:27 UTC 16 December 2026 | v2 Atlas "Feed the fire": shining dreams drift in, offered words burst, gather and pour into one fire (`utils/dreamFire.ts`, `components/v2/atlas/DreamFire.tsx`, 2D canvas, looks fire, galaxy, seed on the preview). A 3D look can replace the drawing over the same machinery |

## Atlas and globe

| # | Rule | His words | Date | Source | Enforced |
|---|---|---|---|---|---|
| A1 | Placement is its own choice, starts off, can be removed | "keepers intentionally place their own artwork on the grid" | 2026-11-19 | WORDING:13 to 27 | `functions/api/atlas.js`, walk.tsx:239 |
| A2 | City only, never an address or area. No region option | "The maximum detail you can get is the city. Never the address. It makes it safe." | 2026-08-09, region removed 2026-08-20 | WORDING:545, WORDING:1107 | `TRUSTED_ATLAS_PLACES`, tests/collector-field.test.ts |
| A3 | Who you are is separate, starts hidden; a name and a city never join unless both were opened | "Part of this is about being seen. If you don't want to be seen, you can uncheck it." | 2026-08-09 | WORDING:537 to 551 | atlas.js `placed_by` rule |
| A4 | Birth date, time and place are shown to nobody. No switch exists | Settled | 2026-08-09 | WORDING:552 | Not enforced by a test |
| A5 | The dream text lives only in the opened piece; rotating dreams, dream hopping and timed hints are retired | "Only in the opened piece card" | 2026-11-16 | MC `todo/plans/atlas-simplification-2026-11-16.md`:7 to 9 | MC tests |
| A6 | If you can't read the dream it does not exist; the dream is the largest text where it appears | "if you can't read the dream it does not exist" | 2026-07-17 | MC-ATLAS:166 to 171 | MC |
| A7 | The resting story is the field of light, not words. The crowd shown as light, the person as text | Ruling | 2026-07-17 | MC-ATLAS:188 | MC |
| A8 | The earth is an engraved atlas warmed by its lights, not a techno dot sphere | Ruling | 2026-07-17 | MC-ATLAS:284 | MC |
| A9 | The orbit ring of 64 glyphs is not the way in; the 64 keep their index as a list | "The orbit ring of code glyphs is a mess" | 2026-07 | MC-ATLAS:571, JOURNEY:95 | MC |
| A10 | The opening of the Atlas is the people, not the artist | "This is not you getting a piece of the planet. This is bringing your dream and your light into the fire" | 2026-07 | MC-ATLAS:563 to 568 | MC |
| A11 | Place words: "alive in {city}" | Ratified words | 2026-07-18 | MC-ATLAS:631 | MC |
| A12 | The ledger is a wall of dreams, with the registry as a second view | Ruled from four options | 2026-07-19 | MC-ATLAS:675 | MC |
| A13 | Honest scale: never claim a crowd; a filter dims, never empties, the map | "Never claim a crowd. Claim the pieces." | 2026-08-09 | WORDING:47, JOURNEY:376 | Not enforced |
| A14 | Every page ends at the globe, gold with lines | Pick 5 | 2026-12-15 | PICKS:10 | Every v2 page has `GlobeFoot` |
| A15 | v2 globe: the horizon at the foot, number 8 behind the piece, the pull back on the opening, brass grid lines joining the artworks, no thread | "there should be grid lines where all of the artworks connect to each other" | 2026-12-16 | DECISIONS:72 | tests/v2-globe-network.test.ts. See conflict 11 |
| A16 | A light never means for sale | Revision log | 2026-12-15 | DECISIONS:64 | v2 AtlasPage |
| A17 | The artworks are a grid of columns and rows that can be sorted and filtered. Choosing a filter (say, all mandalas) animates the others dropping away and the chosen ones gathering. It is an infinite grid with infinite zoom; people must be shown that they can drag, zoom and filter. Pieces can show bigger or smaller | "I like the artworks as A grid. More as column rows, and they can be sorted. So if you click on something and you want to see all mandalas, the other ones animate and drop away, and they come together. people need to know you can click and drag and that it's an infinity zoom and infinity grid they also need to know how to filter" | 2026-12-16 | Thread message, 04:16 UTC 16 December 2026 | Mechanics thread |
| A18 | All works (look E2-A, checked off): pieces lit from behind with shading so they feel three-dimensional; controls fun, minimal, easy to switch, high end (the bars were too maximal); more filters, better structured; pieces can be made bigger and smaller | "Think fun, minimal, easy to switch, infinite board, infinite canvas, high end. I like... a light behind some of these and some shading so it looks more three-dimensional" | 2026-12-16 | Blueprint note, 05:27 UTC 16 December 2026 | Core mechanics build (Wander dock, PR 227); Colour and Place, fold-away and fed-work light in `components/v2/collection/wanderFacets.ts`, `data/v2/workColours.ts` (colours read from photos and titles, placeholder until Adrian corrects) |
| A19 | The globe (look E4-A): much less text; skinned toward the earlier renders (like the Bali spiral of golden lines); more visual impact. Lines from piece to piece are STRAIGHT, because it is a grid. Many pieces in one place orbit like planets (the wider spiral), and you zoom in and out of them | "The direction from art piece to art piece should be a straight line, not rounded. It's a grid. I like the orbit. Think of it like a planetary orbit." | 2026-12-16 | Blueprint note, 05:27 UTC 16 December 2026 | Core mechanics build (globe). Replaces curved great-circle lines |
| A20 | The infinite grid must look and feel infinite, and show by itself that it scrolls, zooms and moves in every direction. Words are not its navigation: the art fills the screen and the controls take almost no room. This narrows A18 (the dock of words was still too much) and, for the canvas controls only, sets D6 aside: a filter is shown as a picture of the thing itself (a work of the series, a colour, a circle the size of the piece, a light), with its name kept for screen readers and one quiet line | "Right now still, you're using words as your navigation and it's taking up so much room. It's not giving me infinite grid feel or look. I don't even know I can scroll and zoom in and zoom out and move all around this." | 2026-12-16 | Thread message, 06:24 UTC 16 December 2026 | v2 Wander: no page header or foot on the canvas, a dock of six picture seeds with one row of choices (`components/v2/collection/WanderDock.tsx`), a dive in on arrival, a shown hand that drags and spreads the canvas on the first visit, a slow drift, a depth line, two fingers or a wheel move it in every direction, spreading past the closest view walks into the work (`wanderView.ts`, `WanderCanvas.tsx`). tests/v2-wander-view.test.ts, tests/art-experience.v2.ts. The first-visit sentence and the word dock of PR 227 and 228 are superseded |

## Pieces and photos

| # | Rule | His words | Date | Source | Enforced |
|---|---|---|---|---|---|
| P1 | Existing photographs only. No front, side, close, back or scale sets | "I'm not going to take thousands of pictures." | 2026-12-16 | `todo/plans/rebuild/framework/creation-list.md`:19 | `components/v2/piece/WorkLayer.tsx` |
| P2 | Rendered pictures are preview only; launch uses a real photograph or none | "Preview only, real photo for launch." | 2026-12-16 | PICKS:43 | HonestLabel on v2 |
| P3 | The take-apart is not for every piece | "Film only for some." | 2026-12-16 | PICKS:45 | v2 shows it on Creation Unfolding only. See conflict 9 |
| P4 | Superseded 16 December, see P16 | | | | |
| P5 | Light Codes are engravings at launch, never the light study, never taken apart before launch | "Engravings for launch." | 2026-12-15, 2026-12-16 | PICKS:25, PICKS:47 | Not built (the DRAWING · ENGRAVED control) |
| P6 | Hands and the making up close are a core visual | Pick 1 | 2026-12-15 | PICKS:7 | Opening placeholder C23 |
| P7 | Every physical artwork is an original, including editions. Never "reproduction" | D07 | 2026-12-15 | DECISIONS:17 | Not enforced |
| P13 | An edition piece is still an original: each one is painted separately, by hand. Never word an edition so it reads as a print or a lesser copy | "editions are original. Each one is painted separate and they're painted by hand." "Most people, when it's an edition, it means it's a print and it's valued much less." | 2026-12-16 | Thread messages, 04:17 UTC 16 December 2026 | Not enforced. Catalogue has `edition`/`editionSize` fields but no piece fills them yet |
| P14 | Every piece is truly one of a kind. Two painted in the same colours are not painted to look identical, so the photos are examples. Someone who wants a piece exactly as shown buys a finished one that is waiting for its caretaker; a piece made to order (S6) will be its own | "If some are painted with the same colors, they're not painted to look identical. These are all examples. These are all things that are truly one of a kind. So if someone likes something exactly how it is, they should buy one that is waiting for owner pre-made." | 2026-12-16 | Thread message, 04:21 UTC 16 December 2026 | Not built: size choice and piece page copy |
| P15 | Each Universal Language design is made at most 50 times small (29 cm), 10 times medium (58 cm) and 5 times large (90 cm). Much larger is possible by commission. Mandalas are one-offs, not numbered | Asked "Are 50 small, 10 medium and 5 large per Universal Language design still right? Are the mandalas numbered too, or is each one a one-off?": "Yes, and potentially much larger but this would be on commission based mandalas one-off." | 2026-12-16 | Project chat, 04:22 UTC 16 December 2026; counts from MC `oracle/MARKETING_POSITIONING.md`:88 to 90 | Not in `data/mockData.ts` yet (no piece has `editionSize`) |
| P8 | Explain the physical work honestly; label renders and models | D05 | 2026-12-15 | DECISIONS:15 | `HonestLabel` |
| P9 | A piece page is a treasure, in fine legacy print; pride through craft, never gamification | Ruling | 2026-07-17 | MC-ATLAS:363 | MC |
| P16 | Build the take-apart machinery now, as real 3D from his own layer files (Creation Unfolding only, P3). The vector source never goes on public GitHub; once the 3D exists the single layer pictures leave `public/` and the model is locked to the site | "are you able to start building the mechanics that we'll need for the splitting apart 3D model?" and "once we create the 3D file, we remove the vector layers and lock it down so people don't just download it" | 2026-12-16 | Adrian in thread, 03:35; backlog 2C.6 | `components/v2/three/`, `functions/v2/model/[name].js`, tests/v2-take-apart-3d.test.ts |
| P17 | The take-apart is a scroll journey: the sheets come apart (front stays in front, seen through at a slight frontal angle; no full turn, 05:07), come back together, move onto the wall and click in, and the wall lights up around it. Every sheet shows wood grain and is at least 5 mm thick. This is the one folding and unfolding way for P12 | "I want the pieces to come apart and maybe kind of rotate... We also want the wood patterning on it. These should be at least 5 millimeters thick... It clicks in and moves onto the wall and the wall kind of lights up and it's there." | 2026-12-16 | Adrian in thread, 04:27 UTC | v2 opening: `components/v2/piece/journey/TakeApartJourney.tsx`, `journey()` in `components/v2/three/explode.ts`, `woodGrain.ts`; pacing in JOURNEY_PHASES, look in theme.ts |
| P18 | When the layers open, the front sheet stays in front and you look through the design; never turn the stack so its side or back faces you. The v2 globe skin follows the ChatGPT renders he liked (dark metal sphere, embossed warm land, warm rim), not the glass skin | "This is directionally the wrong way. The front should be in the front and the back in the back. Also, when it expands, it looks better if you kind of see the design through it, not just the side. Your lighting is also pretty far off." and "I don't like the global glass." | 2026-12-16 | Adrian in thread, 05:07 and 05:08 UTC | `JOURNEY_PHASES.spinTurns` 0 and theme turnY 18 (components/v2/three), `tools/layer-studio/finish.py` defaults; `--v2-globe-skin: metal` in src/master.css |
| P19 | The Making (look E10-A): the stages; a finished piece with its sketch drawn around it; his sketch time-lapses; this is where he talks and people feel him | "I love the idea of a finished piece having a sketch around it. I do have some time lapses of my actual sketch being drawn... this is where I can talk and people can feel me." | 2026-12-16 | Blueprint note, 05:27 UTC 16 December 2026 | Sections build (The Making) |
| P20 | The piece page must not feel like a Shopify product page. It is part of the grid: clear how it relates to the globe behind it, how to move around, and how to zoom back out to the infinite canvas. Earlier mock-ups looked nicer | "This looks like a traditional Shopify buy... I don't know what relation this has to the globe and how to zoom around and navigate, and how to maybe Zoom back out to the infinite canvas." | 2026-12-16 | Blueprint note, 05:27 UTC 16 December 2026 | Core mechanics build (piece page) |
| P21 | The piece page stands the piece on its globe, and that globe is the store: the piece's own light faces you beneath the work, with its place, size, price and status resting beside the light (no thread line, A15). Touching the globe goes to the Atlas. Answers part of P20 | "I really like how it looks on the globe beneath the piece. Maybe this can connect to the artwork also. When I'm viewing the art, you can see the globe and you can see it connected into there. This could be a great store thing. So you can see the location, the cost, other things like that." | 2026-12-16 | Adrian in thread, 05:28 | components/v2/piece/PieceOnGlobe.tsx, renderer mode `piece`, tests/art-experience.v2.ts |
| P10 | No plate is engraved until one marked test piece proves the whole path | Rule | 2026-07 | JOURNEY:377 | Manual |
| P11 | The catalogue names are verified by Adrian and stand as written. "We Rise" (SIG-113) is the right name. The Thunderbird in his older notes is only a bird, not a piece to rename or match | "Name: We Rise is right. Thunderbird: is only a bird. The catalog is right. I've verified the catalog." (an earlier answer, "I'm not sure what we rise is", is replaced by this) | 2026-12-16 | Thread answer, 04:05 UTC 16 December 2026 | `data/mockData.ts` titles |
| P12 | Adrian likes the layers and stacks folding and unfolding; one way of doing it is to be picked, and he is open on which | "The layers and the stacks, them folding and unfolding. I do like them. We just have to pick one way of doing it. And I'm open." | 2026-12-16 | Thread message, 04:16 UTC 16 December 2026 | Answered by P17 (04:27): the scroll journey |

## Prices and stock

| # | Rule | His words | Date | Source | Enforced |
|---|---|---|---|---|---|
| S1 | Public prices stay, including "From", "Originally" and product JSON-LD | "yes" (Q06) | 2026-12-15 | DECISIONS:36 | Live pages |
| S2 | Nothing reads "available" without a counted original; otherwise "Confirm availability" | Q07 | 2026-12-15 | DECISIONS:37, `todo/plans/rebuild/framework/README.md`:188 | `StatusLine`, `availabilityFor`, tests/physical-originals.test.ts |
| S3 | Adrian owns stock, media rights, prices, publishing, rollback and consent | "Adrian owns all of it" | 2026-12-15 | DECISIONS:38 | Process |
| S4 | What was paid is recorded privately and seen only by the current caretaker | "Sale price: record it", D1 only, never public | 2026-06-10 | MC-LEGACY:565, GRID section 5 | Certificate ledger. See conflict 2 (MC `price`) |
| S5 | The 90 cm Doorways is at a shop in Canggu and Adrian still owns it | Corrected by Adrian, 16 December 2026, after his pick "Yes, it is here" (PICKS:51) | 2026-12-16 | PICKS:51, PR 193 | Needs its stock row |
| S6 | Visitors pick their size. Stock is only one option: a piece held small can be chosen larger, made to order, and painted custom | "the goal is for people to pick their size so something that maybe i only have in stock small they can click larger... These can be made custom, painted custom" | 2026-12-16 | Thread message, 04:16 UTC 16 December 2026 | Remaining sections thread. S2 still holds: no "available" without a counted original |

## Words and voice

| # | Rule | His words | Date | Source | Enforced |
|---|---|---|---|---|---|
| W1 | Locked collector screens are used verbatim | Every LOCKED line | 2026-08-09 onward | WORDING (whole file) | `components/collector/copy.ts` |
| W2 | Rewrites are settled in batches, in the workbook | Second walk ruling | 2026-08-20 | WORDING:1142 | `todo/plans/collector-wording-workbook.md` |
| W3 | Unlock is the code button | LOCKED | 2026-08-09 | WORDING:370 | Collector copy |
| W4 | Begin is a standard button with nothing beneath it | Second walk ruling | 2026-08-20 | WORDING:1119 | Collector copy |
| W5 | "Forever" is allowed in his voice; never promise permanent hosting of heavy media | Vocabulary rule | 2026-08-09 | WORDING:375 | Not enforced |
| W6 | A dream, not an intention | Settled | 2026-06 | GRID section 3 | tests/rulings-guard.test.ts |
| W7 | "Ring" never appears in visitor copy | Law 5 | 2026-07-17 | MC-ATLAS:180 | Not enforced |
| W8 | Never "wall art" anywhere | Standing rule | standing | CLAUDE.md:84 | tests/v2-route-meta.test.ts (v2 meta only) |
| W9 | Never "oracle" in SEO for art series pages; UL meta names mandalacodes.com | Standing rule | standing | CLAUDE.md:85 to 86 | tests/v2-route-meta.test.ts |
| W10 | UL alt text and filename patterns; UL pieces are multi-dimensional wooden sculptures | Standing rule | standing | CLAUDE.md:87 to 89 | `utils/universalLanguage.ts` |
| W11 | No em or en dashes; middle dot for inline details | Standing rule | standing | CLAUDE.md:80 to 81 | v2 meta test only |
| W12 | Oracle cards: name the energy, do not tell a story, no identity claims, no explaining the systems on every card | "You shouldn't be telling a story" | 2026-09 | MC-THINK:35 to 50 | MC writing guideline |
| W13 | The card name is his Universal Language title | "The name of the card is what I call the universal language. The title of the artwork. This is my system." | 2026-09-24 | MC-THINK:106 | MC |
| W14 | The work is never bronze. No piece is described as bronze or cast in bronze, in visitor copy or in a plan that describes the work. The palette token `bronze` in the CSS and the rendered metal of the globe are colour names, not claims about the art, and stay | "Never bronze. The body-of-work file's 'wood, bronze, light' is wrong; the work is not bronze." Confirmed for all visitor copy, 16 December 2026 | 2026-11-03, confirmed 2026-12-16 | ar-create `editorial/brands/art.md`:39 (https://github.com/technicianofthesacred/ar-create/blob/main/editorial/brands/art.md) | `DESIGN.md` opening corrected 16 December; tests/rulings-guard.test.ts (no "bronze" in `data/` or `content/`, none in the DESIGN.md description) |
| W15 | History stays general: no counts or exact years for festivals and similar past events ("Burning Man festivals", not "Ten Burning Man festivals" or "2008 to 2022") | "What does it matter to attend festivals? They were salt and pepper. The more specific you get, the more inaccurate, and people don't need the specificity." | 2026-12-16 | Thread answer, 16 December 2026 | About copy (`data/v2/about.ts`, `components/About.tsx`) |

## Design and type

| # | Rule | His words | Date | Source | Enforced |
|---|---|---|---|---|---|
| D1 | v2 headings: thin, widely spaced capitals, Jost 300, 0.2em tracking | Picks 7 and "Heading type, chosen the same day" | 2026-12-15, 2026-12-16 | PICKS:11, PICKS:58 | `.v2-title`, `.v2-heading` in `src/master.css`. CLAUDE.md updated 16 December |
| D2 | Brass and warm gold, not neon. Dark, metallic, meditative first | "elegant metallic or brass and dark espresso and blacks" | 2026-12-15, 2026-08 | PICKS:26, GRID section 1 | Not enforced |
| D3 | Brass only on what can be acted on | Shared design rule | 2026-08-09 | WORDING:1154 | Not enforced |
| D4 | No words laid over art; the opening film is full bleed with nothing on it | "words over art make his name hard to read" | 2026-12-16 | `todo/plans/rebuild/framework/opening-candidates.md`:13 | OpeningPage.tsx:48 |
| D5 | Text colour starts at the 600 step on light grounds | Standing rule | standing | CLAUDE.md:74 | tests/a11y-contrast.spec.ts |
| D6 | No icons, badges or stickers for state | Standing rule | standing | CLAUDE.md:79 | Not enforced |
| D7 | Motion: one large motion (the vault); small payoffs elsewhere never block | "Approved but never blocking" | 2026-08-09 | WORDING:158 to 184 | Collector |
| D8 | Refined and dramatic, about 70% material warmth, 30% interaction; preserve real pigments | D02 | 2026-12-15 | DECISIONS:12 | Not enforced |
| D9 | Text-light. Pages lead with pictures; words are few and woven in. The dream board and the navigation felt daunting and uninviting because of their text | "it's very text heavy... the text feels daunting and uninviting rather than integrated. Same like the navigation." | 2026-12-16 | Blueprint note, 05:27 UTC 16 December 2026 | All v2 pages. Dream board: art-only cards, one-line controls with "refine" (`components/v2/atlas/DreamBoard.tsx`) |

## Pages and structure

| # | Rule | His words | Date | Source | Enforced |
|---|---|---|---|---|---|
| R1 | The opening is about the artist: studio film first, his two lines beside it, Doorways next | "Keep all five, Doorways opens" then settled as film first | 2026-12-16 | `todo/plans/rebuild/framework/opening-candidates.md`:13, PICKS:49 | OpeningPage.tsx |
| R2 | The five hero pieces: UL-102, LC-100, MAN-004, SIG-107, UL-100 | "Keep all five" | 2026-12-16 | PICKS:50 | v2 opening |
| R3 | Two commission doors: Work with me (spaces), A personal commission (art). Superseded by R9 (16 December): the split is by scale and scope | Pick 8 | 2026-12-15 | PICKS:19 | `components/v2/commission/` |
| R4 | The Atlas is where all his work is found, not a separate section | "the atlas is where they can find all of my work and discover" | 2026-12-16 | PICKS:62 | v2 globe foot. Menu still open, conflict 12 |
| R5 | Everything he makes: a floating canvas for wonder plus a grid for finding | Pick 3, "a mix" | 2026-12-15 | PICKS:15 | `WanderCanvas`, `SeeAllGrid` |
| R6 | The art series is the only Universal Language presence here; the oracle lives at mandalacodes.com | Standing rule | standing | CLAUDE.md "Universal Language" | Redirects in App.tsx |
| R7 | The collector pages are a separate house: no menu, no sales prompt | Locked link "Into the artist's website" | 2026-08-09 | `todo/plans/rebuild/framework/README.md`:187 | V2Layout never used on collector routes |
| R8 | The "Make yours" door on Mandala Codes is retired. The two commission doors here (R3) are the only ones | Yes to "Is the 'Make yours' door on Mandala Codes retired?" | 2026-12-16 | `todo/plans/taxonomy/taxonomy.md`, What needs your word, question 4 | MC `/make` already shows the boundary page. MC piece page plans to archive (MC repo) |
| R9 | The two commission doors split by scale and scope, not by who it is for: installations (public, architectural, structural, larger sculptural work, often for businesses) and artworks (fine art, visionary). Replaces the "a piece for you / a piece for your space" framing | "a piece for you and a piece for your space doesn't actually make much sense... one is more installations for businesses, larger sculptural, structural, and then the other would be more like an art piece... It's just scale, scope, public, architectural, or artwork, more normal, fine art, visionary." | 2026-12-16 | Thread message, 04:16 UTC 16 December 2026 | Remaining sections thread |
| R10 | The opening is the studio film, then it moves into the actual art | "The opening should be the video, then it should move into what the actual art is." | 2026-12-16 | Thread message, 04:16 UTC 16 December 2026 | v2 opening (PR 209: film across the top, art next) |
| R11 | The opening carries a small tag card in a corner, like the title label of an art piece, about bringing the formless into form, slightly overlapping the film. It sits on its own ground, never on the picture (D4 holds) | "a small little tag card... almost like the title of an art piece in the corner. And it has to do with bringing formless into form, slightly overlapping." | 2026-12-16 | Blueprint note, 05:27 UTC 16 December 2026 | `components/v2/opening/OpeningPage.tsx` |
| R12 | Room view: pick and swap rooms, try different pieces in them, many scenes to choose including outdoors; picture-centric, minimal controls | "We should be able to pick them, swap them, try different art pieces... Make the vertical more minimal... including outside." | 2026-12-16 | Blueprint note, 05:27 UTC 16 December 2026 | Sections build (room) |
| R13 | Start from what Adrian already built and continue it, never from zero: the garden and ignition (his phone-style step-through flow), Commission and About (his current pages, given extra sparkle) | "Don't start from ground zero, start where I'm at and then continue to build it." "Please don't start from zero. Look at my site and what I've already built" | 2026-12-16 | Blueprint note, 05:27 UTC 16 December 2026 | Process for garden, ignition, Commission, About (strengthens G33). His step-through flow (`components/collector/`) now opens at /collector on v2 hosts too, look only (App.tsx) |
| R14 | Spaces is the art rendered into beautiful rooms and outdoor places, swappable at true size and folded into the room view (R12). No walk-through 3D digital gallery | Chose "Rooms and outdoors only" on the card "Spaces: drop the walk-through 3D gallery and put your art into rooms and outdoor places?" | 2026-12-16 | Decision card, 05:55 UTC 16 December 2026 | Sections build (Spaces, room view) |

## Process and handoffs

| # | Rule | His words | Date | Source | Enforced |
|---|---|---|---|---|---|
| H1 | Never give Adrian a zip for a handoff: plain files on GitHub, as links | "Never give Adrian a zip file for a handoff." | 2026-11-16 | CLAUDE.md:14, MC CLAUDE.md:17 | Process |
| H2 | Merge to `v2` once tests pass, for work that follows a pick | "Merge as tests pass." | 2026-12-16 | PICKS:39 | Process |
| H3 | The private preview is published from his Mac, as him | "Your Mac does it with your login." | 2026-12-16 | PICKS:41 | Process |
| H4 | Build version 2 on the `v2` branch with its own preview database; live site stays up | Adrian asked for it | 2026-12-15 | DECISIONS:66 | Branch |
| H5 | Claude builds version 2; Astra (Codex) only where needed | "Astra only where we need it" | 2026-12-15 | `todo/plans/rebuild/v2-next.md`:3 | Process |
| H6 | The note box in a walkthrough is always open | Second walk ruling | 2026-08-20 | WORDING:1138 | Walkthrough |
| H7 | Ask Adrian design questions with a picture and a reason | "Show me visual and tell me why." | 2026-12-16 | PICKS:49 | Process |
| H10 | Build durable machinery first (engines, data, state) behind swappable themes and placeholders; never wait on his taste or content to build it. Taste calls change settings, not code | "we shouldn't be waiting for those to build the machinery... write as much code as possible that will not be deleted or overwritten if changes to the direction happen" | 2026-12-16 | Adrian in project chat, 03:37 | Process. Take-apart look in `components/v2/three/theme.ts` |
| H11 | Blueprint picks so far: All works E2-A (checked off), Take-apart E1-A (checked off, "pretty damn close", finish it like a high-end studio), Globe E4-A, The Making E10-A. Opening and Dream board: none of these | Picks on the blueprint page | 2026-12-16 | Blueprint note, 05:27 UTC 16 December 2026 | `canon/blueprint/cards.py` |
| H8 | Layers 1 to 3 (the why, these rulings, the system) live once, in `canon/` in this repo. The folder name is `canon`. The front door is `canon/README.md`; other repos point here and keep no copy | "yes, let's do all this", including the name | 2026-12-16 | `todo/plans/taxonomy/taxonomy.md`, What needs your word, question 1 | tests/rulings-guard.test.ts (canon headers, moved-path notes) |
| H9 | Round 6 pictures: Adrian has not liked or disliked any yet. Two saved "likes" (E1-A, E8-A) were not his and are void | "I didn't go through and like and not like any of them yet." | 2026-12-16 | Thread message, 04:16 UTC 16 December 2026 | Like it / Not yet page |

## Superseded

| Old rule | Replaced by | When | Old source still reads it |
|---|---|---|---|
| Curved (great-circle) lines between pieces on the globe | A19 straight lines | 2026-12-16 | Globe code until the core mechanics build changes it |
| Registered pieces are equally lit; engagement does not change brightness | G2 | 2026-12-16 | JOURNEY:389 (marked) |
| MC globe: size band and price set brightness ("potency") | G1, G2 | 2026-12-16 | MC `components/atlas/three/Markers.tsx`:178 to 202 (unmarked, conflict 2) |
| MC cluster grows in size AND brightness with its count (Adrian's answer 2) | Brightness is feeding only (G2); count may still grow size | 2026-12-16 | MC Markers.tsx:205 to 215, MC `todo/plans/repair/phase-2-field-features.md`:104 |
| The light on the map is on by default | A1 placement starts off | 2026-11-19 | WORDING:544, WORDING:1086 (marked 16 December) |
| Widen to region; small town floor at the region | A2 city only | 2026-08-20 | WORDING:419, 465, 475, 548 (marked 16 December) |
| Four privacy rings, everything off | Piece shines by default, person opts in | 2026-08-09 | WORDING:536 (marked) |
| Steward, keeper, holder for the person | G7 caretaker | 2026-08-09 | MC-ATLAS:618 ratified words, MC screens (conflict 4). This site's visible screens fixed 16 December |
| "You are the {ordinal} light", Founding Lights | G9 "You are Light 47" | 2026-08-09 | MC-ATLAS:628, MC screens, conflict 5 |
| The thread from a work to its light | A15 grid lines | 2026-12-16 | atlas-woven.md:83 (marked); spaces.md:27, 51, 164, 283, features.md S17, framework README.md:130, 153, 181, 253 (marked 16 December) |
| Drawing / Layers / Finished control on every piece page | P1, P3 | 2026-12-16 | PICKS:8, framework README.md:42, 79, 161, 210 (marked 16 December) |
| Doorways as the opening's first screen, a gold line drawing it | R1 film first | 2026-12-16 | spaces.md:51 to 55 body under its own settled box (marked 16 December) |
| Serif headings in Fable's book; CLAUDE.md "three fonts and nothing else" | D1 Jost 300 capitals in v2 | 2026-12-15 | CLAUDE.md fonts entry (v2 exception added 16 December) |
| Never headline the smallest size price | S1 keep "From" | 2026-12-15 | DECISIONS:33 Q03, `todo/plans/rebuild/baseline.md`:86 |
| Codex renders shown for a yes before any building | H2 merge as tests pass | 2026-12-16 | PICKS:31 |
| Rotating dreams on the globe, dream hopping | A5 | 2026-11-16 | MC `components/atlas/Globe.tsx`:68 comment |
| P4 Do not build the 3D take-apart; keep a placeholder until he sends vector files | P16 | 2026-12-16 | `todo/plans/rebuild/framework/dissection-and-light.md`:17 (marked 16 December) |
| A city's works merged into one light on the v2 globe | G30 | 2026-12-16 | none left in code |
| Commission doors "a piece for you" and "a piece for your space" (R3 wording) | R9 installations and artworks | 2026-12-16 | R3 above, `components/v2/commission/doors.ts` |

## Open conflicts found 16 December 2026

Numbered as in the audit report. A = an override to fix. B = a later ruling, old text to mark. C = needs Adrian. Items fixed on this site are listed under Fixed 16 December below.

2. A · MC globe ignores the feed's `markerSize` and `brightness` and puts size band, price and city count into brightness. Fixed in mandalacodes PR 460 (adroart/mandalacodes#460), open for Adrian's look before it goes live.
4. A · Retired words on Mandala Codes screens: keeper, steward, intention, collector, Founding Light. Fixed on this site; MC still open. One server text here also remains: the kin letter body in `functions/api/_lib/collectorLetters.js` says "Founding Light" (tests/collector-letters.test.ts asserts it).
5. A · MC ordinal wording against "You are Light 47". Fixed in mandalacodes PR 460, open for review. Kin letter templates there still say "the 7th light" (MC writes frozen, G28).
9. B or C · Take-apart: "Creation Unfolding only" (creation-list.md:19) against "built where Adrian sends layer files" (PICKS:46).
11. C · v2 joins every light; MC joins kin only. One rule for both globes?
12. C · Menu: four words proposed, five built.
13. C · Planting a new dream revokes the old one's public shine (`collectorDreams.js`:993) against "Once it shines it stays shining".
14. A · Answered by G30: many lights at one place orbit that one point. v2 merging a city into one light, and MC's single growing cluster, both need to become the orbit.
15. C · The network section of the positioning document (MC `oracle/MARKETING_POSITIONING.md` section VIII: carriers, verified badges, founding nodes, "N of 50 placed") against G3, G9, G15, G20 and A13. Which parts still stand beside the Resonant Grid? Open, waiting on Adrian.
16. C · How an edition is named on a piece page. P13 (16 December): never so it reads as a print; the word "edition" stays off visitor screens. Proposed: "Original artwork. Cut, layered and painted by hand by Adrian Rasmussen. The third of ten at this size." "No two are painted the same" confirmed true by P14. Visitor places that can show the word today: `components/WorksPage.tsx` (344, 506, 894), `PiecePage.tsx` (42, 570), `PieceConfigurator.tsx` (38, 209), `Store.tsx` (334); MC `components/PiecePage.tsx` (343 to 454). Field names and admin screens keep it. Counts settled by P15. Which numbers have sold is still unknown.


## Fixed 16 December

1. Glow inputs (G2, G4). `feedingActs` counts only the caretaker's own acts: the dream placed, the dream shared, each yearly ritual. Letters (kin, anniversary, passing) no longer feed the light; `functions/api/atlas.js` no longer reads `collector_letters` for the glow; the PiecePage fallback drops letters. No table stores garden answers yet, so they are not counted. Thresholds lowered from [0, 3, 6, 10] to [0, 2, 4, 7], so planting and sharing a dream reaches the second step; the rendered steps stay 0.6, 0.83, 0.94, 1. GRID "Ruled" row corrected.
3. DECISIONS R09 now reads: no approval step, Adrian tends after publication, removal takes effect on the next request (G18).
4. This site only: visible text under `components/v2`, `components/collector`, `components/AtlasPage.tsx` and `components/legacy` now says caretaker and dream. Left as is: Adrian's own lines using "intention" in its plain sense (the opening and the spaces door), and the walkthrough caption "two intentions, separated", which quotes WORDING:221.
6. The v2 studio light rests at `GRID_EMBER_GLOW` (0.24).
7. WORDING region and map default lines marked superseded at each line.
8. CLAUDE.md fonts entry names the v2 Jost 300 capitals.
10. Thread and old opening text marked superseded in spaces.md, features.md S17 and framework README.md; PICKS:8 marked.
11. "Never bronze" (W14): `DESIGN.md` no longer calls the work bronze, and the framework's bronze globe descriptions are marked as the globe's colour, not the material of the work.

12. The garden keeps many answers (was open conflict 17). Each answer is its own row in `collector_garden_answers` (migration 056, applied by hand), under the question it answered, in one of the three homes, and never edited or deleted. Every question answered, in any home, feeds the light once (`feedingActs` `gardenQuestions`): answering the same question again adds nothing (G5). The caretaker's garden screen places answers for every question but the first, which still carries the dream until Adrian writes the dream's own prompt.
13. The v2 Atlas shows the dreams (was open conflict 18): a wall of every shining dream and garden answer under the globe, each beside its piece, with no name; opening one shows its piece with the dream as the largest text, its shining answers, its Light number and "alive in" its city where placed, and turns the globe to that work. `/api/atlas/dreams`.

Guarded by tests/rulings-guard.test.ts.
