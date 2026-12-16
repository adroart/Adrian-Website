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
