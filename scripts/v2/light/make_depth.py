"""
Makes the depth picture that lets light move over a piece (components/v2/piece/MovingLight.tsx).

The layer file of a piece (public/v2/making/layers-<id>/bare-1..6.webp, back to front) says which
layer of wood is on top at every point. This writes that as one small picture, lined up with
the piece's own cut-out: in red, brighter is nearer; in green, the wood itself, a hair inside its outline
so no shadow frays its edge. The layers' photograph is the same one
the cut-out was made from, so its outline alone lines them up (checked at 0.999 for SIG-105).

    python3 scripts/v2/light/make_depth.py SIG-105
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parents[3] / 'public' / 'v2'
WIDTH = 1100


def main(work: str) -> None:
    layers = sorted((ROOT / 'making' / f'layers-{work}').glob('bare-*.webp'), key=lambda p: int(p.stem.split('-')[1]))
    alphas = [np.array(Image.open(p).convert('RGBA'))[..., 3] for p in layers]
    top = np.zeros(alphas[0].shape, np.uint8)
    for i, a in enumerate(alphas):
        top[a > 127] = round((i + 1) * 255 / len(alphas))
    ys, xs = np.nonzero(np.max(alphas, 0) > 40)
    box = (xs.min(), ys.min(), xs.max() + 1, ys.max() + 1)
    cut = Image.open(ROOT / 'cutouts' / f'{work}.webp').size
    size = (WIDTH, round(WIDTH * cut[1] / cut[0]))
    wood = Image.fromarray(np.where(np.max(alphas, 0) > 127, 255, 0).astype(np.uint8)).filter(ImageFilter.MinFilter(5))
    depth, inside = (im.crop(box).resize(size, Image.LANCZOS) for im in (Image.fromarray(top), wood))
    out = Image.merge('RGB', (depth, inside, Image.new('L', size)))
    to = ROOT / 'light' / f'{work}.webp'
    to.parent.mkdir(exist_ok=True)
    out.save(to, lossless=True, method=6)
    print(to, out.size, to.stat().st_size)


if __name__ == '__main__':
    main(sys.argv[1])
