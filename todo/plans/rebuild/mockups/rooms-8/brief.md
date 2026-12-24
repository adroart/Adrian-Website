# Rooms round 8 · better places to hang the work (Codex renders)

24 December 2026. Adrian: "Let's render significantly better rooms", and "rendering new rooms should be done through Codex". The terrace, hallway and lobby are weak; the lobby reads as a hotel front desk. These are proposals for him to pick from. Nothing here goes on the site until he picks.

## Hard rules for every image
- It must pass as a real architectural photograph: real camera and lens (about 35 mm equivalent, f/8), natural light falloff, small real-world imperfections (scuffs, uneven plaster, dust, slight vignetting), real materials. No CG sheen, no plastic surfaces, no impossible symmetry, no glossy "render" look. Nothing may look AI-generated or rendered.
- The wall where art hangs is EMPTY: no art, frames, mirrors, shelves, sconces, words, signs or people anywhere on that wall.
- Shot straight on at eye level (camera about 150 cm high), the wall parallel to the image plane, verticals vertical.
- Furniture stays low, below the hanging area. The clear wall area above it is large and centred.
- 3:2 landscape, 2400x1600 px, saved as JPG (quality about 88).
- Two images per take: day, and evening. Evening is the exact same camera and room, with warm lamplight. Make the evening by editing the day image so the geometry stays identical.
- Never bronze. No place may name or suggest Bali (no rice terraces, no Balinese carving, no frangipani, no thatched alang-alang roof).
- No people. No brand names. No text anywhere.

## Rooms (two takes each, A and B; drop a weak take yourself, keep at least one per room)
| Id | Place | Wall | Furniture |
|---|---|---|---|
| loft | Collector's loft | board-formed concrete, about 500 cm wide | low long linen sofa |
| gallery | Private gallery | white wall about 600 cm, polished concrete floor | one low oak bench |
| entrance | Entrance hall (replaces hallway) | tall lime-plaster wall about 400 cm, oak floor | slim stone console |
| lounge | Hotel lounge (replaces lobby) | tall plaster wall about 700 cm | long upholstered banquette, low tables, warm. NO reception desk |
| veranda | Covered veranda (replaces terrace) | limewashed or stone wall about 500 cm, under a deep roof overhang | a daybed; garden light at the edges |
| meditation | Meditation room | warm plaster wall about 400 cm, timber floor | floor cushions |
| library | Library study | plain wall section about 300 cm in the middle, walnut shelves at both sides (shelves outside the plain section) | reading chair |
| restaurant | Restaurant | long banquette wall about 600 cm | small tables |
| spa | Retreat spa lounge | stone or tadelakt wall about 450 cm | low lounger |
| boardroom | Boardroom | timber or plaster wall about 500 cm | the end of a long table |
| ceremony | Ceremony hall | quiet wooden gathering space, wall about 600 cm | floor seating. Sacred but not religious: no altars, statues or symbols |
| kitchen | Open kitchen and dining | plaster wall about 450 cm | long oak table below |

## Files
`R8-<room>-<take>-day.jpg` and `R8-<room>-<take>-evening.jpg` in this folder, for example `R8-loft-A-day.jpg`.

## Measure every kept take
In pixels on the 2400x1600 image, written to `measure-<batch>.json` (merged later into `rooms-measure.json`), keyed `<room>-<take>`:
`{ "day": file, "evening": file, "kind": "render", "imageW": 2400, "imageH": 1600, "floorPx": y of the floor line at the wall, "wallLeftPx": x of the wall's left edge, "ref": { "aPx": [x,y], "bPx": [x,y], "distanceCm": n }, "wallCm": { "w": n, "h": n }, "furniture": { "centreXPx": x, "wCm": n, "hCm": n } }`
The two ref points are on the wall itself at hang height (about 150 cm above the floor), for example the wall's own left and right edges, with their real distance apart. Do not use furniture ends: furniture stands in front of the wall.

## Notes
Write `results-<batch>.md`: every take you made, how many tries, and what each got wrong (honestly: anything that looks rendered, any symmetry, anything on the wall, any measurement doubt). Do not commit or push; Claude does that.
