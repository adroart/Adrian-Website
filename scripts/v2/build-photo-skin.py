"""
The photo skin for a take-apart (Adrian, 16 December 2026: "skin it so it
actually looks like the finished piece").

Takes the straight-on photograph of the finished piece and the layer masks
(bake-layer-frames.ts --masks, kept outside the repository), lines the photo
up with the model, and writes one texture per layer:

  - where that layer is the one you see in the photo, the photo itself;
  - where a layer above hides it, the layer's own colours carried in from its
    visible parts (push-pull fill), so a sheet pulled forward still looks like
    itself and never shows the pattern of the sheet that covered it.

  python3 scripts/v2/build-photo-skin.py PHOTO MASK_DIR OUT_DIR --name <hash> [--width 1024]

Writes OUT_DIR/<hash>-skin-1.webp ... (back board first). Prints the fit.
"""
import argparse
import os

import numpy as np
from PIL import Image, ImageFilter

ap = argparse.ArgumentParser()
ap.add_argument('photo')
ap.add_argument('masks')
ap.add_argument('out')
ap.add_argument('--name', required=True)
ap.add_argument('--width', type=int, default=1024)
ap.add_argument('--jpg', action='store_true', help='also write JPEG skins, for tools/layer-studio')
args = ap.parse_args()

names = sorted(f for f in os.listdir(args.masks) if f.startswith('mask-'))
masks = [np.asarray(Image.open(os.path.join(args.masks, f)).convert('L'), dtype=np.float32) / 255 for f in names]
H, W = masks[0].shape
union = np.clip(sum(masks), 0, 1) > 0.5

photo = Image.open(args.photo).convert('RGB')
pa = np.asarray(photo, dtype=np.float32)
# The piece is everything that is not the white ground.
fg = (pa.min(axis=2) < 235)
ys, xs = np.nonzero(fg)
x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1


def fit(dx, dy, s):
    """Photo crop around the piece bounds, nudged and scaled, resized onto the mask frame."""
    cw, ch = (x1 - x0) * s, (y1 - y0) * s
    cx, cy = (x0 + x1) / 2 + dx, (y0 + y1) / 2 + dy
    box = (cx - cw / 2, cy - ch / 2, cx + cw / 2, cy + ch / 2)
    return photo.transform((W, H), Image.EXTENT, box, Image.BILINEAR)


def score(img):
    a = np.asarray(img, dtype=np.float32)
    f = a.min(axis=2) < 235
    return (f & union).sum() / max(1, (f | union).sum())


best = (score(fit(0, 0, 1)), 0, 0, 1.0)
for s in (0.99, 0.995, 1.0, 1.005, 1.01):
    for dx in (-3, -1.5, 0, 1.5, 3):
        for dy in (-3, -1.5, 0, 1.5, 3):
            v = score(fit(dx, dy, s))
            if v > best[0]:
                best = (v, dx, dy, s)
print(f'fit IoU {best[0]:.3f} at dx {best[1]} dy {best[2]} scale {best[3]}')
aligned = np.asarray(fit(best[1], best[2], best[3]), dtype=np.float32)


def push_pull(img, known):
    """Fill unknown pixels from known ones, coarse to fine."""
    levels = []
    c, k = img * known[..., None], known.astype(np.float32)
    while min(c.shape[:2]) > 4:
        levels.append((c, k))
        h2, w2 = c.shape[0] // 2, c.shape[1] // 2
        c4 = c[:h2 * 2, :w2 * 2].reshape(h2, 2, w2, 2, 3).sum(axis=(1, 3))
        k4 = k[:h2 * 2, :w2 * 2].reshape(h2, 2, w2, 2).sum(axis=(1, 3))
        c, k = c4, k4
    filled = c / np.maximum(k, 1e-6)[..., None]
    for c, k in reversed(levels):
        up = np.asarray(Image.fromarray(np.clip(filled, 0, 255).astype(np.uint8)).resize((c.shape[1], c.shape[0]), Image.BILINEAR), dtype=np.float32)
        own = c / np.maximum(k, 1e-6)[..., None]
        w = np.clip(k, 0, 1)[..., None]
        filled = own * w + up * (1 - w)
    return filled


os.makedirs(args.out, exist_ok=True)
n = len(masks)
for i in range(n):
    above = np.zeros((H, W), dtype=bool)
    for j in range(i + 1, n):
        above |= masks[j] > 0.5
    # Shrink the visible area a little so a sheet never takes the shadow or edge of the one above.
    mine = Image.fromarray(((masks[i] > 0.5) & ~above).astype(np.uint8) * 255).filter(ImageFilter.MinFilter(5))
    visible = np.asarray(mine) > 127
    if visible.sum() < 50:
        visible = masks[i] > 0.5
    # Near what the photo shows, carry its colours in; further under the
    # sheets above, a calm field of the layer's own wood colour with a soft
    # grain, so a sheet pulled out never shows blotches of shadow.
    tex = push_pull(aligned, visible)
    seen = aligned[visible]
    lum = seen.mean(axis=1)
    calm = np.median(seen[lum >= np.percentile(lum, 35)], axis=0)
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    rng = np.random.default_rng(i + 1)
    phase = rng.uniform(0, 6.28)
    wave = np.sin(yy / H * 70 + np.sin(xx / W * 5 + phase) * 1.6 + np.sin(xx / W * 23) * 0.25)
    grain = 1 - 0.07 * np.power((wave + 1) / 2, 6)
    field = calm[None, None, :] * grain[..., None]
    near = np.asarray(Image.fromarray(visible.astype(np.uint8) * 255).filter(ImageFilter.GaussianBlur(14)), dtype=np.float32) / 255
    w = np.clip(near * 2.5, 0, 1)[..., None]
    tex = np.where(visible[..., None], aligned, tex * w + field * (1 - w))
    # A sheet the photo barely shows (the back board) is seen only in deep
    # shadowed pockets; its own colour reads better than those spots.
    share = visible.sum() / max(1, (masks[i] > 0.5).sum())
    if share < 0.05:
        tex = field
    out = Image.fromarray(np.clip(tex, 0, 255).astype(np.uint8))
    out = out.resize((args.width, round(args.width * H / W)), Image.LANCZOS)
    path = os.path.join(args.out, f'{args.name}-skin-{i + 1}.webp')
    out.save(path, quality=84)
    if args.jpg:
        # A JPEG beside it for the layer studio's GLB (glTF reads JPEG and PNG, not WebP).
        out.save(path[:-5] + '.jpg', quality=88)
    print(path, f'{visible.mean() * 100:.1f}% seen in the photo')
