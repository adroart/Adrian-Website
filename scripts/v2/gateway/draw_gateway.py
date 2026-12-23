#!/usr/bin/env python3
"""Draw one short code as the dandelion, ready for the laser (canon/rulings.md D18).

    pip install shapely==2.2.0 numpy opencv-python-headless zxing-cpp
    python3 scripts/v2/gateway/draw_gateway.py 2JU2 --out some/folder
    python3 scripts/v2/gateway/draw_gateway.py --out some/folder        (chooses an even code)

It writes <code>.svg (black is burned, every shape closed, none overlapping) and
<code>.png, then reads the drawing back as simulated photos: flat, small, tilted,
blurred, dim and on wood grain, as drawn and with the burn spread 0.1 mm.
It stops with an error, and the file must not be engraved, if too few are read.

Everything is measured in dots of the 25 by 25 grid, centre at 0, 0, until the
last step, which turns it onto its point and makes one dot DOT_MM wide.
"""
import argparse
import json
import subprocess
import sys
from pathlib import Path

import cv2
import numpy as np
import zxingcpp
from shapely import STRtree
from shapely.affinity import rotate, scale, translate
from shapely.geometry import LineString, MultiPolygon, Point, Polygon
from shapely.ops import unary_union

HERE = Path(__file__).resolve().parent
SIDE, MID, TURN = 25, 12, 2 * np.pi
EYES = [(-9, -9), (9, -9), (-9, 9)]
SMALL = (6, 6)
GAP = 0.325        # clear wood between neighbours
THIN = 0.295       # nothing burned or left standing is narrower
DOT_MM = 1.2       # waits for Adrian's test burn
PAGE_MM = 62
STRANDS = 64
STRAND_LENGTHS = [1, .45, .8, .3, .95, .5, .75, .35]  # mirrored, so all four sides match
PASS = 50          # of 55 simulated photos


def disc(x, y, r):
    return Point(x, y).buffer(r, 16)


CLEAR = unary_union([disc(x, y, 4.45) for x, y in EYES])  # the big circles need clear wood around them


def polar(r, a):
    return (r * np.cos(a), r * np.sin(a))


def square_edge(a):
    return 12.5 / max(abs(np.cos(a)), abs(np.sin(a)))


def stroke(points, widths):
    """A soft line with rounded ends whose width changes along it."""
    if len(points) == 1:
        return disc(*points[0], widths[0] / 2)
    ends = [disc(*p, w / 2) for p, w in zip(points, widths)]
    return unary_union([unary_union(pair).convex_hull for pair in zip(ends, ends[1:])])


def wavy(x, y, r, depth, waves, phase):
    a = np.linspace(0, TURN, 97)[:-1]
    q = r + depth * np.cos(waves * a + phase)
    return Polygon(np.c_[x + q * np.cos(a), y + q * np.sin(a)])


class Code:
    def __init__(self, grid):
        self.grid = np.array(grid).reshape(SIDE, SIDE)
        cells = [(x, y) for x in range(-MID, MID + 1) for y in range(-MID, MID + 1)]
        self.dark = [c for c in cells if self.is_dot(*c)]
        self.light = [c for c in cells if not self.is_dot(*c) and not self.in_circle(*c)]

    @staticmethod
    def in_circle(x, y):
        return any(max(abs(x - a), abs(y - b)) <= 3 for a, b in EYES) or max(abs(x - 6), abs(y - 6)) <= 2

    @staticmethod
    def in_ring(x, y):
        a, b = abs(x - 6), abs(y - 6)
        return max(a, b) == 3 and a + b < 6

    def is_dark(self, x, y):
        return bool(self.grid[y + MID, x + MID])

    def is_dot(self, x, y):
        return not self.in_circle(x, y) and not self.in_ring(x, y) and self.is_dark(x, y)


def middle_dots(code):
    """Cover the dark places with separate circles, one bigger circle wherever they clump."""
    small = .335
    free = set(code.dark)
    rng = range(-MID - 1, MID + 2)
    light = [(x, y) for x in rng for y in rng if (x, y) not in free and not code.in_ring(x, y)]
    light += [(x, y) for x in rng for y in rng if code.in_ring(x, y) and not code.is_dark(x, y)]
    clumps = [
        ((1, 1), [(a, b) for a in (0, 1, 2) for b in (0, 1, 2)], 1.52),
        ((0, 0), [(0, 0), (1, 0), (-1, 0), (0, 1), (0, -1)], 1.12),
        ((.5, .5), [(0, 0), (1, 0), (0, 1), (1, 1)], .84),
        ((.5, 0), [(0, 0), (1, 0)], .66),
        ((0, .5), [(0, 0), (0, 1)], .66),
    ]
    found = []  # x, y, least radius, most radius
    for (cx, cy), cells, least in clumps:
        places = sorted(((x, y) for x in range(-MID, MID + 1) for y in range(-MID, MID + 1)),
                        key=lambda p: (np.hypot(p[0] + cx, p[1] + cy), p))
        for x, y in places:
            here = [(x + a, y + b) for a, b in cells]
            if not all(c in free for c in here):
                continue
            u, v = x + cx, y + cy
            most = min(min(np.hypot(u - a, v - b) for a, b in light) - .24, least + .3)
            if (most < least
                    or any(np.hypot(u - a, v - b) < least + r + GAP for a, b, r, _ in found)
                    or any(np.hypot(u - a, v - b) < least + small + GAP for a, b in free - set(here))
                    or np.hypot(u - 6, v - 6) < 3.4 + GAP + least):
                continue
            found.append((u, v, least, most))
            free -= set(here)
    found += [(x, y, small if np.hypot(x - 6, y - 6) > 4.13 else .3, .46) for x, y in free]

    # Let every dot grow until it would crowd a neighbour, a light place or the small circle's ring.
    p = np.array(found)
    radius, growing = p[:, 2].copy(), np.ones(len(p), bool)
    apart = np.hypot(p[:, None, 0] - p[None, :, 0], p[:, None, 1] - p[None, :, 1]) + np.eye(len(p)) * 99
    ring = np.hypot(p[:, 0] - 6, p[:, 1] - 6)
    beside = p[:, 2] < .32
    while growing.any():
        t = radius + growing * .005
        crowded = ((t[:, None] + t[None, :] + GAP > apart) & (growing[:, None] | growing[None, :])).any(1)
        stop = crowded | (t > p[:, 3]) | (ring < 3.4 + np.where(beside, .296, GAP) + t)
        growing &= ~stop
        radius += growing * .005
    return [(x, y, r) for (x, y, _, _), r in zip(found, radius)]


def strands(code, dots):
    """Strands grow out of the dots nearest the edge, up to two from each; the rest stand free."""
    dot_room = [disc(x, y, r + GAP) for x, y, r in dots]
    light = STRtree([Point(c) for c in code.light])
    rays = []
    for i in range(STRANDS):
        a = (i + .5) / STRANDS * TURN
        k = min(i % 16, 15 - i % 16)
        start = square_edge(a) + .95
        rim = 22.6 + .9 * np.cos(8 * a)
        end = start + (rim - start) * STRAND_LENGTHS[k] if rim - start > 2.6 else rim * (1 - .03 * (k % 2))
        while start < rim and (disc(*polar(start, a), .42).intersects(CLEAR)
                               or any(disc(*polar(start, a), .3).intersects(g) for g in dot_room)):
            start += .05
        rays.append((a, start, max(end, start + .7), rim))

    def bend(ray):
        return min(1.6, (ray[2] - ray[1]) * .45)

    options = []
    for i, ray in enumerate(rays):
        a, start, _, _ = ray
        if start > square_edge(a) + 2.2:
            continue
        for j, (x, y, r) in enumerate(dots):
            reach = np.hypot(x - polar(start, a)[0], y - polar(start, a)[1])
            if reach > 3.4:
                continue
            t = np.linspace(0, 1, 15)[:, None]
            p0, p1, p2 = np.array([x, y]), np.array(polar(start - .15, a)), np.array(polar(start + bend(ray), a))
            curve = [tuple(q) for q in (1 - t) ** 2 * p0 + 2 * t * (1 - t) * p1 + t * t * p2]
            body = stroke(curve, [.56] * len(curve))
            if (body.intersects(CLEAR)
                    or any(m != j and body.intersects(g) for m, g in enumerate(dot_room))
                    or len(light.query(LineString(curve).buffer(.42), predicate='intersects'))):
                continue
            options.append((reach - .35 * r, i, j, curve, body))

    joined, used = {}, {}
    for _, i, j, curve, body in sorted(options, key=lambda o: o[0]):
        if i in joined or used.get(j, 0) >= 2:
            continue
        beside = [(i - 1) % STRANDS, (i + 1) % STRANDS]
        room = body.buffer(GAP)
        if any(joined[m][0] != j and room.intersects(joined[m][2]) for m in beside if m in joined):
            continue
        if any(room.intersects(stroke([polar(rays[m][1], rays[m][0]), polar(rays[m][2], rays[m][0])], [.6, .6]))
               for m in beside if m not in joined):
            continue
        joined[i] = (j, curve, body)
        used[j] = used.get(j, 0) + 1

    shapes = []
    for i, ray in enumerate(rays):
        a, start, end, rim = ray
        tip = .62 + .62 * (end - 13) / 10
        t = np.linspace(0, 1, 14)
        width = [.58 + .1 * u + (tip * 1.25 - .68) * max(0, (u - .72) / .28) ** 1.6 for u in t]
        along = t
        if i in joined:
            curve = joined[i][1]
            shapes.append(stroke(curve, [.56 + .03 * u for u in np.linspace(0, 1, len(curve))]))
            along = np.linspace(bend(ray) / (end - start), 1, 12)
        shapes.append(stroke([polar(start + (end - start) * u, a) for u in along], list(np.interp(along, t, width))))
        r = end + 1.55
        while r < rim - .2:
            shapes.append(disc(*polar(r, a), .38 + .018 * (r - 13)))
            r += 1.5
    return shapes


def circles(code):
    """Three big circles, slightly hand shaped, and the small one with its broken ring."""
    shapes = []
    for i, (x, y) in enumerate(EYES):
        shapes += [wavy(x, y, 3.5, .09, 3, i * TURN / 4).difference(disc(x, y, 2.5)), wavy(x, y, 1.6, .04, 5, i)]
    shapes += [disc(*SMALL, .86), disc(*SMALL, 2.26).difference(disc(*SMALL, 1.6))]

    around = sorted((np.arctan2(y - 6, x - 6), code.is_dark(x, y))
                    for x in range(3, 10) for y in range(3, 10) if code.in_ring(x, y))
    n = len(around)
    first = next((i for i, (_, dark) in enumerate(around) if not dark), 0)
    k = 1
    while k <= n:
        i = (first + k) % n
        if not around[i][1]:
            k += 1
            continue
        more = 0
        while around[(i + more + 1) % n][1]:
            more += 1
        a, b = around[i][0], around[(i + more) % n][0]
        while b < a:
            b += TURN
        if more:
            arc = np.linspace(a, b, max(2, int((b - a) * 14)))
            shapes.append(stroke([(6 + 3.05 * np.cos(u), 6 + 3.05 * np.sin(u)) for u in arc], [.7] * len(arc)))
        else:
            shapes.append(disc(6 + 3.1 * np.cos(a), 6 + 3.1 * np.sin(a), .38))
        k += more + 1
    return shapes


def draw(grid):
    """The whole dandelion as separate closed shapes, in millimetres, standing on its point."""
    code = Code(grid)
    dots = middle_dots(code)
    whole = unary_union([*(disc(*d) for d in dots), *strands(code, dots), *circles(code)])
    for _ in range(2):  # soften corners, close slits, drop slivers
        whole = whole.buffer(THIN / 2, 16).buffer(-THIN, 16).buffer(THIN / 2, 16)
    return scale(rotate(MultiPolygon(list(whole.geoms)), 45, origin=(0, 0)), DOT_MM, DOT_MM, origin=(0, 0))


# Writing: runs of points go back to true arcs and lines, so Illustrator gets few, clean nodes.

def circle_through(a, b, c):
    m = np.array([b - a, c - a]) * 2
    if abs(np.linalg.det(m)) < 1e-9:
        return None
    o = np.linalg.solve(m, [b @ b - a @ a, c @ c - a @ a])
    return o, np.hypot(*(o - a))


def outline(coords, tol=.006):
    p = np.array(coords)[:-1]
    n = len(p)
    heading = [np.arctan2(*(p[(i + 1) % n] - p[i])[::-1]) for i in range(n)]
    turns = [abs((heading[i] - heading[i - 1] + np.pi) % TURN - np.pi) for i in range(n)]
    p = np.roll(p, -int(np.argmax(turns)), 0)
    p = np.r_[p, p[:1]]
    out, i = f'M{p[0][0]:.3f} {p[0][1]:.3f}', 0
    while i < n:
        j, arc = i + 1, None
        while j < n:
            q = circle_through(p[i], p[(i + j + 1) // 2], p[j + 1])
            if q is None or q[1] > 60:
                break
            centre, r = q
            run = p[i:j + 2]
            middles = (run[1:] + run[:-1]) / 2
            if (np.abs(np.hypot(*(run - centre).T) - r).max() > tol
                    or np.abs(np.hypot(*(middles - centre).T) - r).max() > tol * 2.5):
                break
            angles = np.unwrap(np.arctan2(*(run - centre).T[::-1]))
            if abs(angles[-1] - angles[0]) > np.pi * .95:
                break
            arc = (r, int(angles[-1] > angles[0]))
            j += 1
        if arc and j > i + 1:
            out += f'A{arc[0]:.3f} {arc[0]:.3f} 0 0 {arc[1]} {p[j][0]:.3f} {p[j][1]:.3f}'
            i = j
            continue
        k = i + 1
        while k < n:
            step = p[k + 1] - p[i]
            length = np.hypot(*step)
            if length < 1e-9 or np.abs((p[i + 1:k + 1] - p[i]) @ np.array([-step[1], step[0]]) / length).max() > tol:
                break
            k += 1
        out += f'L{p[k][0]:.3f} {p[k][1]:.3f}'
        i = k
    return out + 'Z'


def svg(shapes):
    placed = translate(shapes, PAGE_MM / 2, PAGE_MM / 2)
    path = ''.join(outline(ring.coords) for g in placed.geoms for ring in (g.exterior, *g.interiors))
    return (f'<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="{PAGE_MM}mm" '
            f'height="{PAGE_MM}mm" viewBox="0 0 {PAGE_MM} {PAGE_MM}"><path fill="#000" fill-rule="evenodd" d="{path}"/></svg>\n')


# Reading it back.

def picture(shapes, size=1000):
    big = size * 4
    img = np.full((big, big), 255, np.uint8)
    for g in shapes.geoms if hasattr(shapes, 'geoms') else [shapes]:
        cv2.fillPoly(img, [np.round((np.array(r.coords) + PAGE_MM / 2) * big / PAGE_MM * 16).astype(np.int32)
                           for r in (g.exterior, *g.interiors)], 0, cv2.LINE_AA, 4)
    return cv2.resize(img, (size, size), interpolation=cv2.INTER_AREA)


def photo(img, rng, turn, px=450, tilt=0, blur=0, gain=1, noise=2, dusk=False):
    """The drawing as a phone might catch it: turned, tilted, far, out of focus, in poor light."""
    px = round(px * DOT_MM)
    t, a = np.radians(tilt), np.radians(turn)
    corners = []
    for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
        u, v = x * np.cos(a) - y * np.sin(a), x * np.sin(a) + y * np.cos(a)
        z = 1 + .35 * np.sin(t) * u
        corners.append([u * np.cos(t) / z * px / 2 + px * .7, v / z * px / 2 + px * .7])
    m = cv2.getPerspectiveTransform(np.float32([[0, 0], [1000, 0], [1000, 1000], [0, 1000]]), np.float32(corners))
    side = int(px * 1.4)
    img = cv2.GaussianBlur(img, (0, 0), max(.01, 350 / px))
    out = cv2.warpPerspective(img, m, (side, side), borderValue=[int(v) for v in img[3, 3]]).astype(np.float32)
    if blur:
        out = cv2.GaussianBlur(out, (0, 0), blur)
    if dusk:
        out *= np.linspace(1, .5, side, dtype=np.float32)[None, :, None]
    return np.clip(out * gain + rng.normal(0, noise, out.shape), 0, 255).astype(np.uint8)


def on_wood(img, rng):
    grain = cv2.GaussianBlur(rng.normal(0, 1, img.shape[:2]).astype(np.float32), (0, 0), 25, sigmaY=1.2)
    grain = (grain / grain.std())[..., None]
    a = img.astype(np.float32) / 255
    bare, burned = np.float32([125, 170, 205]) + grain * 9, np.float32([45, 62, 88]) + grain * 6
    return np.clip(a * bare + (1 - a) * burned, 0, 255).astype(np.uint8)


def times_read(img, url):
    """How many of 55 simulated photos ZXing reads."""
    rng = np.random.default_rng(1)
    paper = cv2.cvtColor(img, cv2.COLOR_GRAY2BGR)
    wood = on_wood(paper, rng)
    looks = [(paper, k) for k in ({}, {'px': 200}, {'px': 130}, {'tilt': 20}, {'tilt': 30}, {'tilt': 45}, {'blur': 2.5},
                                  {'px': 300, 'tilt': 20, 'blur': 1, 'gain': .3, 'noise': 6, 'dusk': True})]
    looks += [(wood, k) for k in ({'px': 350}, {'px': 300, 'tilt': 30, 'blur': 1},
                                  {'px': 300, 'tilt': 15, 'gain': .35, 'noise': 5, 'dusk': True})]
    return sum(any(r.text == url for r in zxingcpp.read_barcodes(photo(base, rng, turn, **k)))
               for base, k in looks for turn in (0, 12, -20, 45, 80))


def main():
    args = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    args.add_argument('code', nargs='?', help='four characters from the directory at /qr; left out, an even one is chosen')
    args.add_argument('--out', type=Path, default=Path('.'))
    args = args.parse_args()
    asked = ['npx', 'tsx', str(HERE / 'grid.ts'), *([args.code] if args.code else [])]
    sample = json.loads(subprocess.run(asked, check=True, capture_output=True, text=True, cwd=HERE).stdout)

    shapes = draw(sample['grid'])
    reads = {f'{burn} mm burn': times_read(picture(shapes.buffer(burn, 16) if burn else shapes), sample['url'])
             for burn in (0, .1)}
    narrow = THIN * DOT_MM
    thin = shapes.difference(shapes.buffer(-narrow * .48).buffer(narrow * .49)).area
    tight = shapes.buffer(narrow * .48).buffer(-narrow * .49).difference(shapes).area
    west, north, east, south = shapes.bounds
    good = min(reads.values()) >= PASS and shapes.is_valid and max(thin, tight) < .05
    print(json.dumps({'code': sample['code'], 'good': good, 'read of 55': reads, 'shapes': len(shapes.geoms),
                      'mm': [round(east - west, 1), round(south - north, 1)],
                      'too thin mm2': round(thin, 3), 'too tight mm2': round(tight, 3)}))
    if not good:
        sys.exit('This code does not pass. Choose another code; do not engrave this one.')
    args.out.mkdir(parents=True, exist_ok=True)
    (args.out / f"{sample['code']}.svg").write_text(svg(shapes))
    cv2.imwrite(str(args.out / f"{sample['code']}.png"), picture(shapes, 2000))


if __name__ == '__main__':
    main()
