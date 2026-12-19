"""
Where each cut-out sits inside its full photograph (data/v2/detailSources.ts).

The piece page lays the sharp photograph over the cut-out once a visitor looks
closer (components/v2/piece/DetailSharp.tsx). This finds the cut-out's box in
the photograph: a coarse search over size and place on small, high-passed
copies, then a fine search with the photograph brought to the cut-out's own
scale, with a sub-pixel peak.

  pip install opencv-python-headless numpy
  python3 scripts/v2/detail-sources.py <folder of photographs named ID.jpg/ID.img> out.json

Photographs come from the media library (/media/image/<coverImage>); any size
works, the box is in shares. Copy each box with a score of 0.8 or better into
the data file as [left, top, width, height].
"""
import cv2, numpy as np, json, sys, os
def load_cut(p):
    c = cv2.imread(p, cv2.IMREAD_UNCHANGED)
    if c.shape[2] == 3: c = np.dstack([c, np.full(c.shape[:2], 255, np.uint8)])
    return c
def gray(a): return cv2.cvtColor(a[:, :, :3], cv2.COLOR_BGR2GRAY).astype(np.float32)
def match(O, T, M):
    r = cv2.matchTemplate(O, T, cv2.TM_CCORR_NORMED, mask=M)
    r[~np.isfinite(r)] = -1
    _, mx, _, loc = cv2.minMaxLoc(r)
    return mx, loc, r
def register(orig_p, cut_p):
    O0 = cv2.imread(orig_p, cv2.IMREAD_COLOR); oh, ow = O0.shape[:2]
    C0 = load_cut(cut_p)
    Og = gray(O0)
    # high-pass so a white backdrop and exposure do not dominate the match
    def hp(g): return g - cv2.GaussianBlur(g, (0, 0), 6)
    best = None
    for rot in range(1):
        C = np.rot90(C0, rot).copy() if rot else C0
        ch, cw = C.shape[:2]
        Cg = gray(C); A = C[:, :, 3]
        kmax = min(ow / cw, oh / ch)
        f = 220 / max(ow, oh)
        Os = hp(cv2.resize(Og, (round(ow*f), round(oh*f)), interpolation=cv2.INTER_AREA))
        for k in np.linspace(0.55*kmax, kmax, 40):
            tw, th = round(cw*k*f), round(ch*k*f)
            if tw < 8 or th < 8 or tw > Os.shape[1] or th > Os.shape[0]: continue
            T = hp(cv2.resize(Cg, (tw, th), interpolation=cv2.INTER_AREA))
            Mk = (cv2.resize(A, (tw, th), interpolation=cv2.INTER_AREA) > 250).astype(np.float32)
            Mk = cv2.erode(Mk, np.ones((3,3), np.uint8))
            if Mk.sum() < 50: continue
            sc, loc, _ = match(Os, T, Mk)
            if best is None or sc > best[0]: best = (sc, rot, k, loc[0]/f, loc[1]/f)
    sc, rot, k, x, y = best
    C = C0; ch, cw = C.shape[:2]; Cg = gray(C); A = C[:, :, 3]
    # fine: the photograph brought down to the cut-out's own scale, so both are equally sharp
    T = hp(Cg)
    Mk = cv2.erode((A > 250).astype(np.float32), np.ones((5, 5), np.uint8))
    fb = None
    for kk in np.linspace(k * 0.97, k * 1.03, 31):
        sw, sh = ow / kk, oh / kk
        S = hp(cv2.resize(Og, (round(sw), round(sh)), interpolation=cv2.INTER_AREA))
        pad = 6
        cx, cy = x / kk, y / kk
        x0, y0 = max(0, int(cx) - pad), max(0, int(cy) - pad)
        x1, y1 = min(S.shape[1], int(cx) + cw + pad), min(S.shape[0], int(cy) + ch + pad)
        R = S[y0:y1, x0:x1]
        if R.shape[0] < ch or R.shape[1] < cw:
            continue
        s2, loc, r = match(R, T, Mk)
        if fb is None or s2 > fb[0]:
            lx, ly = loc
            dx = dy = 0.0
            if 0 < lx < r.shape[1] - 1:
                a, b, c = r[ly, lx - 1], r[ly, lx], r[ly, lx + 1]; d = a - 2 * b + c
                dx = 0.5 * (a - c) / d if d != 0 else 0
            if 0 < ly < r.shape[0] - 1:
                a, b, c = r[ly - 1, lx], r[ly, lx], r[ly + 1, lx]; d = a - 2 * b + c
                dy = 0.5 * (a - c) / d if d != 0 else 0
            # back in the photograph's own pixels (the resize keeps its corner, so shares carry over)
            fb = (s2, kk, (x0 + lx + dx) * ow / sw, (y0 + ly + dy) * oh / sh, cw, ch)
    s2, kk, fx, fy, _, _ = fb
    # box in the original (cut-out pixel edges, so the box is cw*kk wide exactly)
    return dict(score=round(float(s2), 4), coarse=round(float(sc), 3), box=[fx/ow, fy/oh, cw*kk/ow, ch*kk/oh], ow=ow, oh=oh)

if __name__ == '__main__':
    import glob, json, os
    from concurrent.futures import ProcessPoolExecutor
    src, out = sys.argv[1], sys.argv[2]
    sys.path.insert(0, os.getcwd())

    def one(path):
        pid = os.path.splitext(os.path.basename(path))[0]
        cut = 'public/v2/cutouts/%s.webp' % pid
        if not os.path.exists(cut):
            return pid, None
        try:
            r = register(path, cut)
            r['box'] = [float(v) for v in r['box']]
            return pid, r
        except Exception as e:  # a photograph that will not read keeps the cut-out alone
            return pid, {'error': str(e)}

    found = {}
    with ProcessPoolExecutor(4) as ex:
        for pid, r in ex.map(one, sorted(glob.glob(os.path.join(src, '*')))):
            if r:
                found[pid] = r
    json.dump(found, open(out, 'w'), indent=0)
    print(len(found), 'matched')
