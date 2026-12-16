# Round 6 · results

[Brief](brief.md) · 16 December 2026. These are pictures to react to, not approved design, and none of them goes into the public app. Adrian marks each one Like it or Not yet.

**Made with** Codex CLI 0.177.4 and its built-in image tool, signed in with a ChatGPT plan, no API key. Every picture started from real photographs in `../revamp-art/`, from the studio film, or from a reference drawn for this round (listed at the end).

**True in every picture:** the art is recognisably the real piece, but fine carving is redrawn. Use the real photographs for anything public. Typefaces are close to the site's, not exact.

## Batch 1

| File | Tries | What it got wrong, or what to know |
|---|---|---|
| `E1-A.png` | 3, third kept | The first had holes in the back board; the second grew a seventh sheet. The kept one has six sheets and a solid back. The sheets look thicker than the real 5 mm. Colours per sheet are guesses: the layer pictures carry shapes, not paint |
| `E1-B.png` | 1 | Back board at the left, front frame at the right. The sheets stand on a floor, where the brief says floating |
| `E1-phone.png` | 1 | None seen. "Front frame" is the layer name in `data/v2/takeApart.ts` |
| `E3-A.png` | 3, third kept | The first put single lights in open sea. The second spread the lights over other islands, which breaks G30. In the kept one the spiral stays at Bali |
| `E3-B.png` | 3, third kept | One single light still sits in the sea beside Japan. The spiral is drawn wider than Bali itself, and that is how the orbit reads at this distance |
| `E3-phone.png` | 3, third kept | The second lost the spiral |
| `E8-A.png` | 1 | The film frame is wider than the real one, so its edges are invented |
| `E8-B.png` | 1 | The small line under the heading came out gold. Gold is for things you can press (D3), so it should be ivory |
| `E8-phone.png` | 1 | The film fades into the dark at its lower edge. The brief did not ask for that |

Adrian at the bench is redrawn from a real film frame. Keep the real film on the site.

## Batch 2

| File | Tries | What it got wrong, or what to know |
|---|---|---|
| `E2-A.png`, `E2-B.png` | 1 each | Relative sizes come from a layout drawn to the catalogue's real measurements. The light falls on Doorways Of The Unknown only |
| `E4-A.png`, `E4-B.png` | 1 each | The coastline follows real map data. Every light's place is invented and labelled "Sample lights" |
| `E5-A.png`, `E5-B.png` | 1 each | The four dreams are invented and labelled "Sample dreams". The dreams read as glowing handwriting, not as cards of light. The phone one is small type |
| `E7-A.png` | 2, second kept | The first drew the land as raised metal and the light too small to see. In the kept one Bali's shape is approximate |
| `E7-B.png` | 2, second kept | Same first failure. Shows the piece itself warming with its light |

## Batch 3

| File | Tries | What it got wrong, or what to know |
|---|---|---|
| `E6-A.png` | 1 | Sizes of the three pieces are not to scale |
| `E6-B.png` | 1 | The answers read as twigs with lights. Closer to a garden than to the grid |
| `E9-A.png` | 2, second kept | The first drew the 90 cm piece about a third too large. The kept one measures half the person's height, which is right |
| `E9-B.png` | 1 | The 119 cm piece looks slightly large for the seated person. Do not use it to judge size |
| `E10-A.png` | 1 | The front sheet shows the finished piece, not the open front frame. Use the sheets in `E1-A.png` |
| `E10-B.png` | 1 | None seen. The stand under the piece is invented |
| `E11-A.png`, `E11-B.png` | 1 each | The left room is invented. A real photograph of an installed piece should replace it |

## References drawn for this round

Two spiral diagrams (22 and 64 lights), a Bali map from open coastline data, two wall layouts at true relative size, and a sheet of the six softened layer pictures already public in `public/v2/take-apart/mandala-six/`. No cut file or vector was opened, attached or saved here.

## Batch 4 · stand-ins for the machinery

Saved as `.jpg`, not `.png`: twelve 2400 px rooms as PNG would add about 60 MB to the repo for good.

| File | Tries | What to know |
|---|---|---|
| `R-<room>-day.jpg`, `R-<room>-evening.jpg` (six rooms) | 1 each | Drawn over a measured plan, then measured again in the finished picture. Floor line and wall corners landed within 3 pixels of plan at 1536 px, and day and evening agree within 5. Enlarged from 1536 to 2400 px, so they are slightly soft. The living room lamp and plant sit further out than `rooms.ts` says |
| `rooms-measure.json` | | In the shape of `RoomPhoto` in `data/v2/rooms.ts`. The two reference points are the wall's own left and right edges at 150 cm, not the sofa ends, because the sofa stands in front of the wall and would make a hung piece slightly wrong |
| `M-drawn.jpg`, `M-cut.jpg`, `M-painted.jpg`, `M-assembled.jpg`, `M-lit.jpg` | 1 each | One invented stand-in mandala, one camera. Never show it as Adrian's work. In `M-cut` the sheets are not all the same size |

**Not made.** `C27-space`: a "documented space" that never existed must not be invented; it waits for a real photograph. `C22-bench`: a real film frame of Adrian at the bench already exists in `../revamp-art/hero-studio.mp4`, so use that.
