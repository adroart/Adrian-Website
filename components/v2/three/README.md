# The 3D runtime (version 2)

The only folder on the site that imports three.js. Everything here is loaded
lazily, on a page that shows a take-apart, on a device on the full tier.

| File | Runs where | What it does |
|---|---|---|
| `model/contours.ts` | build, tests | Reads SVG path data, flattens curves, simplifies past cutting accuracy, sorts rings into shapes and holes |
| `model/buildMesh.ts` | build, tests | Extrudes each layer to its thickness and stacks them with no spacers, back board first |
| `model/pack.ts` | build, browser, tests | The packed, scrambled model format (not a standard 3D file) |
| `explode.ts` | browser, tests | The parting: where each sheet sits for a spread, frames, scroll |
| `theme.ts` | browser | The look. Adrian's taste calls change values here, never the engine |
| `TakeApartScene.ts` | browser | The three.js scene, drawn on demand |
| `TakeApart3D.tsx` | browser | React wrapper, falls back silently on any failure |

## Adding a piece's take-apart

1. Put his layer file in a private folder outside the repo (on Creation, `4 Coding/private/layers/<piece>/`). Never commit it.
2. `npx tsx scripts/v2/build-layer-model.ts <file or folder> --work <id> --width-mm <width> --names "Back board,..."`
3. `CHROMIUM_PATH=/opt/pw-browsers/chromium npx tsx scripts/v2/bake-layer-frames.ts public/v2/model/<hash>.bin --key <key> --out public/v2/take-apart/<slug>`
4. Add the set to `data/v2/takeApart.ts` with `model` and `baked`. Only pieces Adrian names get one (canon/rulings.md P3).

## Tiers

Full: the 3D sheets. Light and data saver: the baked frames, scrubbed by the same slider. Reduced motion: five stills. Any 3D failure drops to the frames without a message. Try each on the preview with `?tier=full|light|still`.

## Photo skin (Adrian, 16 December 2026: "skin it so it actually looks like the finished piece")

1. Layer masks, written OUTSIDE the repo (they trace the cut file):
   `npx tsx scripts/v2/bake-layer-frames.ts public/v2/model/<hash>.bin --key <key> --out /private/masks --masks 1600`
2. `python3 scripts/v2/build-photo-skin.py <straight-on photo> /private/masks public/v2/model --name <hash>`
   lines the photo up with the model (prints the fit) and writes `<hash>-skin-N.webp`: the photo where that sheet is the one you see, the sheet's own colours where another covers it.
3. Set `skins: N` on the set's model (data/v2/takeApart.ts) and re-bake the frames; the bake picks the skins up by itself.

Skins are served only through `functions/v2/model`, like the model. With no skins the sheets fall back to the theme's wood tones and grain.

## The scroll journey (P17)

`journey(progress)` in explode.ts turns one scroll number into: apart, a full turn, back together, onto the wall with a click, the wall lighting. `TakeApartJourney` (components/v2/piece/journey) drives it on the opening; pacing is `JOURNEY_PHASES`, look is theme.ts and the `--color-v2-wall*` tokens. Baked as `journey-NN.webp` with `--journey 36`.
