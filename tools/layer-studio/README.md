# Layer studio

One command turns a layered drawing and a photo of the finished piece into:

- `stills/`: five studio pictures (whole, coming apart, apart, back together, lit on the wall)
- `film.mp4`: the whole journey as a film (with `--film`)
- `web.glb`: a compressed 3D model for any web page, viewer or AR
- `<WORK>.glb`: the full model, to open and keep working on in Blender

It's built for Adrian's layered wood pieces, but nothing in it is specific to one piece.

## Run it (on Creation)

From the repository root:

```
tools/layer-studio/studio.sh "~/4 Coding/private/layers/creation-unfolding.pdf" \
  --work SIG-105 --width-mm 710 \
  --photo todo/plans/rebuild/revamp-art/SIG-105.jpg \
  --names "Back board,Deep ground,Ground,Pattern,Lattice,Front frame" \
  --out "$HOME/4 Coding/private/studio/SIG-105" --film --quality final
```

- **Layer file:** the Illustrator export as a PDF or SVG, with one top-level layer or group per sheet, back board first. It stays in a private folder and never goes into git.
- **`--width-mm`:** the real width. Change it to preview the same piece at another size, which is useful for commissions.
- **`--thickness`:** sheet thickness in mm. The default is 5, and nothing is drawn thinner than 5 (ruling P17).
- **`--photo`:** a straight-on photo of the finished piece on a plain light ground. Each sheet takes the part of the photo where it's the one you see. Where another sheet covers it, it takes its own colours. Without a photo, the sheets get plain wood tones.
- **`--quality`:** `draft` is fast. `final` renders 4K at 256 samples, which takes a while.
- **`--out`:** must be outside the repository, because the masks trace the cut file.

What it needs on the Mac: Node (already there), Python 3 with Pillow and numpy, Poppler for PDFs (`brew install poppler`), and Blender (`brew install --cask blender`). Set `BLENDER=/path/to/Blender` if it isn't on the PATH.

## The four steps

| Step | Tool | What happens |
| --- | --- | --- |
| 1 | `scripts/v2/build-layer-model.ts` | Reads each layer's outlines and makes solid sheets of real thickness, stacked with no spacers. Takes seconds. |
| 2 | `bake-layer-frames.ts --masks`, then `build-photo-skin.py` | Lines up the photo with the model (it prints how well they fit) and cuts one skin per sheet. |
| 3 | `tools/layer-studio/to-glb.ts` | Writes a standard glTF file with real millimetres, the photo skins, and darker cut edges. |
| 4 | `tools/layer-studio/finish.py` (Blender) | Applies satin wood with a slight bevel, sets up the key, rim and wall light, and plays the same journey the website plays. Writes the stills, the film and the web model. |

Look settings are flags on `finish.py`: `--wall`, `--light`, `--open-depth`, `--turn-x`, `--turn-y`, `--spin`, `--bevel-mm`, `--view`, `--seconds`, `--fps`. Pacing matches `JOURNEY_PHASES` in `components/v2/three/explode.ts`.

## What else it can do

- **Any layered piece:** other mandalas, and Light Codes when they're multi-layer.
- **Commission previews:** the same drawing at the size someone asks for (`--width-mm`), lit on a wall.
- **Product and social stills:** the stills are ready to post.
- **Films for the opening and The Making:** `--film`.
- **A model for AR or other sites:** `web.glb` opens in any glTF viewer.
- **Hand finishing:** open `<WORK>.glb` in Blender to change the light, add a room, or move the camera by hand.

## Where Sculta fits

[Sculta](https://raw.githubusercontent.com/wrong-nebula/sculta/main/README.md) is an open-source, headless 3D modelling engine for AI agents that exports GLB. It builds shapes from code (boxes, lofts, sweeps, text). Its readme doesn't describe reading a layered drawing or photo textures, so step 1 here is our own reader, which is exact to Adrian's cut lines and takes seconds.

Sculta is a good fit for extra objects around a piece, such as a frame, a plinth, a wall bracket or simple room furniture. It runs through `npx -y sculta-3d` with nothing to install. Its GLB opens in the same Blender step.
