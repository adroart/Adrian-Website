# Rooms round 9 · more places, and beds remade (Codex renders)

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

## Round 9 context
24 December 2026. Adrian liked round 8 ("this is great") but "the beds are a little bit off": the veranda daybeds and spa loungers looked wrong. He asked for hotel and retreat receptions and more places. A reception desk IS wanted this round; the art wall is behind it.

Beds and loungers must be believable, correctly built furniture: real proportions, legs that meet the floor, a mattress that sits in its frame, linen that drapes with weight. No warped frames, no floating parts, no melted shapes. In the evening pictures, show at least one real lamp in the room (floor lamp, table lamp or wall-washer off the art wall) so the warm light has a source.

## Rooms (two takes each, A and B; keep at least one per room)
| Id | Place | Wall | Furniture |
|---|---|---|---|
| hotelreception | Hotel reception | stone or plaster wall about 600 cm behind the desk | long stone reception desk about 110 cm high, kept well below the hanging area; nothing on the wall |
| retreatreception | Retreat centre reception | warm plaster or timber wall about 450 cm | low timber desk, plants at the edges only |
| suite | Hotel suite bedroom | plaster wall about 400 cm | a real double bed with low headboard (headboard top below about 110 cm), two side tables and lamps |
| yoga | Yoga and movement studio | long plaster wall about 700 cm, timber floor | a few mats rolled at one side |
| villa | Double-height villa living room | tall wall about 550 cm wide and 600 cm high | low sofa and armchairs |
| privatedining | Private dining room | calm plaster wall about 400 cm at the end of the table | one long table and chairs |
| landing | Stairwell landing | wall about 300 cm, stair visible at one side | a slim bench or nothing |
| clinic | Wellness clinic waiting room | soft plaster wall about 450 cm | low upholstered seating |
| tasting | Tea or wine tasting room | timber or plaster wall about 400 cm | a low tasting counter or table |
| veranda | Covered veranda (remake the daybed) | limewashed or stone wall about 500 cm under a deep roof overhang | a well-built daybed; garden light at the edges |
| spa | Retreat spa lounge (remake the lounger) | stone or tadelakt wall about 450 cm | a well-built low lounger |
## Files
`R9-<room>-<take>-day.jpg` and `R9-<room>-<take>-evening.jpg` in this folder, for example `R9-loft-A-day.jpg`.

## Measure every kept take
In pixels on the 2400x1600 image, written to `measure-<batch>.json` (merged later into `rooms-measure.json`), keyed `<room>-<take>`:
`{ "day": file, "evening": file, "kind": "render", "imageW": 2400, "imageH": 1600, "floorPx": y of the floor line at the wall, "wallLeftPx": x of the wall's left edge, "ref": { "aPx": [x,y], "bPx": [x,y], "distanceCm": n }, "wallCm": { "w": n, "h": n }, "furniture": { "centreXPx": x, "wCm": n, "hCm": n } }`
The two ref points are on the wall itself at hang height (about 150 cm above the floor), for example the wall's own left and right edges, with their real distance apart. Do not use furniture ends: furniture stands in front of the wall.

## Notes
Write `results-<batch>.md`: every take you made, how many tries, and what each got wrong (honestly: anything that looks rendered, any symmetry, anything on the wall, any measurement doubt). Do not commit or push; Claude does that.
