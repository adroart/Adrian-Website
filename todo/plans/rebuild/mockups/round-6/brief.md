# Round 6 · the look of each moving part (Codex renders)

16 December 2026. Adrian: "we need ChatGPT working on these visual effects." The build threads build the machinery with placeholder themes; these renders settle the look. Adrian marks each one Like it or Not yet; liked looks become theme settings for the matching build thread. Ideas to react to, never imported into the public app.

## Rules every image follows (canon/rulings.md)
- Never bronze (W14). The work is wood, pigment, stone, light engraving. Metal in the interface is brass and warm gold, not neon (D2); brass only on what can be pressed (D3).
- Dark espresso and near-black grounds, about 70% material warmth, 30% interaction (D8). Real pigments of the piece kept.
- No words over art (D4). Headings in thin wide-spaced capitals, Jost 300, 0.2em tracking, colour #f3e7cf (D1). No icons, badges or stickers (D6). No em dashes.
- Existing photos only: start from the real artwork photos in `../revamp-art/` (manifest.json). Never invent a new piece. Carving gets redrawn, so say so in results.
- Grid: a dot's SIZE is the piece (size and price), its GLOW is the caretaker's feeding (G-rules). Many lights in one place orbit that one point in a slow spiral, never spread to other places, never merged (G30). Zooming in reveals where they sit, for example around Bali (G31). Say "dream", never "intention"; never "ring" in visible words.
- Award-level digital studio finish, but every effect leads to the art; nothing gimmicky.

## Images (two takes each, A and B, desktop 16:9 unless noted; phone 9:19.5 where noted)

| Id | Section | What the frame shows |
|---|---|---|
| E1 | Take-apart | Creation Unfolding (SIG-105) mid pull-apart: 6 flat wooden layers 5 mm thick floating apart along the viewing axis, the solid back layer last, soft studio light, dark ground. A: frontal three-quarter. B: side view showing the depth. Phone too. |
| E2 | Wander canvas | The endless canvas: many real works hung on a dark infinite plane at true relative sizes, one in focus with a soft warm pool of light, the rest receding. A: calm grid. B: loose salon hang. |
| E3 | Globe clusters | The gold-line globe with horizon: thin gold lines joining every work; at Bali a tight slow spiral of many small lights orbiting one point; elsewhere single lights of different sizes and glows. A and B: two spiral densities. Phone too. |
| E4 | Globe zoom | Zoomed into Bali: the spiral opens into lights placed around the island, coastline in fine gold line. |
| E5 | Dreams wall | A wall of short handwritten-feeling dreams beside the art pieces they belong to, each dream a soft card of light, the piece photo beside it. A: wall. B: column on phone. |
| E6 | Garden | The garden: answers growing as small lights in a dark field, each linked to a piece. |
| E7 | Ignition and embers | A dim ember (unregistered, glow 0.24) and the moment a caretaker lights it: the dot warms, a thin line runs to the grid. Two frames side by side, before and after. |
| E8 | Opening | Full-bleed studio film frame (Adrian at the bench) with NOTHING on it; his words below in clear space; Doorways one scroll down. A and B: two type layouts. Phone too. |
| E9 | The room | A piece at true scale on a wall in a quiet room (hotel lobby feel), person for scale, warm evening light. |
| E10 | The Making | A page band: studio film still, the take-apart of Creation Unfolding, tools and wood on the bench, all dark and warm. |
| E11 | Commission | Two doors side by side (two commission paths) as tall lit openings in a dark wall, words below the pictures. |

## Output
Files go in this folder as `E1-A.png`, `E1-B.png`, `E1-phone.png` and so on, with `results.md` listing tries and problems, like round 1. Push to branch `claude/codex-round-6` and say when it's done.

## Batch 4 · placeholder renders that drop straight into data (asked by the sections build, PR 206)

Placeholder art only, never Adrian's pieces, never words on the image.

**Rooms (`data/v2/rooms.ts`).** Six walls, straight on, eye level, empty wall area centred above the furniture. Two images each: by day, and the same room in evening lamplight. 3:2 landscape, 2400 px wide. Files `R-<room>-day.png`, `R-<room>-evening.png`.

| Room | Wall | Furniture |
|---|---|---|
| living | 420 cm | sofa 230 cm wide, 82 cm high, centred; floor lamp right; plant left |
| bedroom | 380 cm | bed 180 wide, 105 high, centred; two side tables |
| dining | 400 cm | table 200 wide, 76 high; two chairs |
| hallway | 300 cm | console 120 wide, 80 high, centred; door frame at left |
| office | 360 cm | desk 150 wide, 75 high; chair; plant right |
| lobby | 900 cm | low bench 260 wide; two large plants (preview only) |

For each image, measure in pixels and write in `rooms-measure.json`: `floorPx` (floor line y), `wallLeftPx` (wall's left edge x), and `ref: { aPx, bPx, distanceCm }`, two points on the wall at hang height with their real distance apart (for example the two ends of the sofa).

**The Making (`data/v2/making.ts` STATIONS[].media).** Five square frames of ONE placeholder layered wooden mandala from one locked camera position: `M-drawn.png` (pencil drawing on paper), `M-cut.png` (raw laser-cut birch layers, unpainted), `M-painted.png` (painted layers drying), `M-assembled.png` (layers stacked, hands sanding an edge, hands only, no face), `M-lit.png` (finished piece in warm light).

**Commission, optional.** `C27-space.png` (one documented space) and `C22-bench.png` (Adrian at the bench, hands or from behind).
