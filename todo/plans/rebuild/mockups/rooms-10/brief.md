# Rooms round 10 · outdoor walls, hospitality, wellness and home (Codex renders)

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

## Round 10 context
25 December 2026. Adrian chose "Render more rooms" (project chat). Rounds 8 and 9 are on the v2 site. Same rules as round 9: believable, correctly built furniture; every evening picture shows at least one real lamp (outdoors: a lantern or wall light off the art wall) so the warm light has a source. Art that hangs here is layered wood, warm and calm.

## Rooms (two takes each, A and B; keep at least one per room)
| Id | Place | Wall | Furniture |
|---|---|---|---|
| terrace | Outdoor terrace (replaces the old drawn one) | rendered or stone wall about 500 cm, open sky above or a light pergola, real daylight | low outdoor sofa or benches, potted plants at the edges only |
| gardenwall | Garden wall | old stone or limewashed garden wall about 600 cm, gravel or lawn in front | a stone or timber bench; planting low and at the ends only |
| teahouse | Tea house | timber or clay plaster wall about 360 cm | low tea table, floor cushions or low stools; no tea ceremony props on the wall |
| cafe | Cafe | plaster or brick wall about 500 cm | small round tables and chairs, a banquette or bench along the wall |
| boutique | Boutique shop | plaster wall about 450 cm | a low plinth or display table well below the hanging area; nothing on the wall |
| companyreception | Company reception | stone, timber or plaster wall about 600 cm behind a desk | a long reception desk about 110 cm high, low lounge chairs; no logo or signage |
| soundhealing | Sound healing room | warm plaster or timber wall about 500 cm, timber floor | floor mats and bolsters, a few singing bowls or a gong set low at one side, never on the wall |
| bathroom | Bathroom with a bath | tadelakt, stone or plaster wall about 350 cm | a freestanding bath centred below the wall; no taps or mirrors on the hanging area |
| study | Study | plaster or timber wall about 350 cm | a desk and chair, a reading lamp; shelves only at the sides, outside the plain wall |
## Files
`R10-<room>-<take>-day.jpg` and `R10-<room>-<take>-evening.jpg` in this folder, for example `R10-loft-A-day.jpg`.

## Measure every kept take
In pixels on the 2400x1600 image, written to `measure-<batch>.json` (merged later into `rooms-measure.json`), keyed `<room>-<take>`:
`{ "day": file, "evening": file, "kind": "render", "imageW": 2400, "imageH": 1600, "floorPx": y of the floor line at the wall, "wallLeftPx": x of the wall's left edge, "ref": { "aPx": [x,y], "bPx": [x,y], "distanceCm": n }, "wallCm": { "w": n, "h": n }, "furniture": { "centreXPx": x, "wCm": n, "hCm": n } }`
The two ref points are on the wall itself at hang height (about 150 cm above the floor), for example the wall's own left and right edges, with their real distance apart. Do not use furniture ends: furniture stands in front of the wall.

## Notes
Write `results-<batch>.md`: every take you made, how many tries, and what each got wrong (honestly: anything that looks rendered, any symmetry, anything on the wall, any measurement doubt). Do not commit or push; Claude does that.
