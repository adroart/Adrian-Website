/* ═════════ ALL WORKS: every piece once, on one field. It begins at the centre, sharp, and the light spreads outward as the rest arrives ═════════ */
const ORDER = ["UL-102","MAN-037","UL-143","OBJ-002","MAN-012","UL-118","LC-110","UL-159","OBJ-018","MAN-028","UL-134","LC-126","MAN-003","UL-109","LC-101","UL-150","OBJ-009","MAN-019","UL-125","LC-117","SIG-102","UL-100","MAN-035","UL-141","LC-133","MAN-010","UL-116","LC-108","UL-157","OBJ-016","MAN-026","UL-132","LC-124","MAN-001","UL-107","MAN-042","UL-148","OBJ-007","MAN-017","UL-123","LC-115","SIG-100","SIG-112","MAN-033","UL-139","LC-131","MAN-008","UL-114","LC-106","UL-155","OBJ-014","MAN-024","UL-130","LC-122","SIG-107","UL-105","MAN-040","UL-146","OBJ-005","MAN-015","UL-121","LC-113","UL-162","OBJ-021","MAN-031","UL-137","LC-129","MAN-006","UL-112","LC-104","UL-153","OBJ-012","MAN-022","UL-128","LC-120","SIG-105","UL-103","MAN-038","UL-144","OBJ-003","MAN-013","UL-119","LC-111","UL-160","OBJ-019","MAN-029","UL-135","LC-127","MAN-004","UL-110","LC-102","UL-151","OBJ-010","MAN-020","UL-126","LC-118","SIG-103","UL-101","MAN-036","UL-142","OBJ-001","MAN-011","UL-117","LC-109","UL-158","OBJ-017","MAN-027","UL-133","LC-125","MAN-002","UL-108","LC-100","UL-149","OBJ-008","MAN-018","UL-124","LC-116","SIG-101","SIG-113","MAN-034","UL-140","LC-132","MAN-009","UL-115","LC-107","UL-156","OBJ-015","MAN-025","UL-131","LC-123","SIG-108","UL-106","MAN-041","UL-147","OBJ-006","MAN-016","UL-122","LC-114","UL-163","SIG-110","MAN-032","UL-138","LC-130","MAN-007","UL-113","LC-105","UL-154","OBJ-013","MAN-023","UL-129","LC-121","SIG-106","UL-104","MAN-039","UL-145","OBJ-004","MAN-014","UL-120","LC-112","UL-161","OBJ-020","MAN-030","UL-136","LC-128","MAN-005","UL-111","LC-103","UL-152","OBJ-011","MAN-021","UL-127","LC-119","SIG-104"], RINGS = [9, 16, 20, 28, 36, 64], TILE = 256;
const FIELD = { ring: [], born: {}, full: {}, until: 0, seen: false, busy: 0, dots: null };
/* a ring is one small picture holding its pieces. Each piece wakes a moment after the one before it, from the centre out */
/* unpacked away from the screen's own work, so nothing stutters as it lands */
const soft = im => new Promise((ok, no) => { im.onload = ok; im.onerror = no; }).then(() => createImageBitmap(im));
function loadRing(r, then) {
  if (FIELD.ring[r]) return; const im = new Image, me = FIELD.ring[r] = {}; FIELD.busy++;
  const ok = b => { FIELD.busy--; me.pic = b; me.ready = 1; const step = [70, 40, 30, 20, 14, 8][r]; let t = Math.max(performance.now(), FIELD.until); ORDER.forEach(id => { const o = ID[id]; if (o.r === r) { FIELD.born[id] = t; t += step; } }); FIELD.until = t; then(); };
  im.src = `ring${r}.webp`; soft(im).then(ok, () => { FIELD.busy--; FIELD.ring[r] = null; });
}

function pWorks(id) {
  if (ID[ORDER[0]].k == null) ORDER.forEach((id, k) => { let r = 0, i = k; while (i >= RINGS[r]) i -= RINGS[r++]; Object.assign(ID[id], { k, r, ri: i }); });
  V.innerHTML = `<main id="works"><canvas aria-label="Every work, once"></canvas><div class="top"><div class="sc">${[['all', 'Everything'], ...Object.entries(KIND)].map(([k, n]) => `<button class="w" data-k="${k}">${n}</button>`).join('')}</div><input class="fi" type="search" placeholder="Find by name" aria-label="Find by name"><select class="fi" aria-label="Colour" style="width:150px"><option value="">Any colour</option>${['natural', 'gold', 'red', 'green', 'blue', 'violet', 'light'].map((c, i) => `<option value="${c}">${['Natural wood', 'Gold and earth', 'Red and rose', 'Green', 'Blue', 'Violet', 'White'][i]}</option>`).join('')}</select></div>
 <button class="wm" data-go="made/UL-102"><video src="ex/paint.mp4" muted loop playsinline ${still ? '' : 'autoplay'} aria-hidden="true"></video><span class="wt"></span><span class="lk">How it is made</span></button>
 <div class="foot"><span class="lab cnt"></span><div class="row"><button class="w" data-z="1.7">Closer</button><button class="w" data-z=".588">Further</button><button class="w" data-all>See them all</button></div></div></main>`;
  const cv = $('#works canvas'), x = cv.getContext('2d'), S = 132, BOT = innerWidth < 901 ? 138 : 64, wm = $('.wm'), F = FIELD;
  let TOP = 64, kind = 'all', q = '', col = '', D = 1, w = 0, h = 0, cam = { x: 0, y: 0, z: 1 }, fly = null, aim = null, vel = [0, 0], tr = null, raf = 0, last = 0, vz = 0, cells = [], cols = 1, rows = 1, light = null, hand = null, lit = '', intro = 0;
  const alive = () => cv.isConnected, kick = () => { if (!raf && alive()) raf = requestAnimationFrame(frame); };
  if (!F.dots) { F.dots = new Image; F.dots.src = 'dots.webp'; } F.dots.complete || F.dots.addEventListener('load', kick);
  const shade = document.createElement('canvas'); shade.width = shade.height = 128; { const s = shade.getContext('2d'), g = s.createRadialGradient(64, 64, 30, 64, 64, 64); g.addColorStop(0, 'rgba(0,0,0,.75)'); g.addColorStop(.6, 'rgba(0,0,0,.42)'); g.addColorStop(1, 'rgba(0,0,0,0)'); s.fillStyle = g; s.fillRect(0, 0, 128, 128); }

  /* ── what to fetch next: the ring nearest the light, then the large picture of whatever is close ── */
  let fulls = 0;
  function fetchNext(v) {
    if (!cells.length) return; const dist = v => Math.hypot(v.x - light.x, v.y - light.y);
    if (F.busy < (F.ring[0]?.ready ? 2 : 1)) { const near = {}; for (const c of v) if (!F.ring[c.o.r]) near[c.o.r] = Math.min(near[c.o.r] ?? 1e9, dist(c)); const r = F.ring[0] || kind !== 'all' || q || col ? Object.keys(near).sort((a, b) => near[a] - near[b])[0] : 0; if (r != null) loadRing(+r, kick); }
    if (fulls < 2 && F.ring[0]?.ready && !fly?.done) {
      const c = v.filter(c => !F.full[c.o.id] && F.born[c.o.id] && c.s * .8 * D > 330 && Math.abs(c.x - w / 2) < w / 2 + c.s * .3 && Math.abs(c.y - h / 2) < h / 2 + c.s * .3).sort((a, b) => dist(a) - dist(b))[0];
      if (c) { const im = new Image, me = F.full[c.o.id] = {}; fulls++; im.src = IMG(c.o); soft(im).then(b => { me.pic = b; me.at = performance.now(); }, () => { }).finally(() => { fulls--; kick(); }); kick(); }
    }
  }

  const pick = () => ORDER.map(i => ID[i]).filter(o => (kind === 'all' || o.g === kind) && (!q || o.t.toLowerCase().includes(q)) && (!col || o.c.includes(col)));
  /* the field takes the shape of the screen, and fills from the middle out */
  const lay = l => {
    TOP = $('#works .top').offsetHeight - 8; const n = l.length; if (!n) return []; const A = w / Math.max(200, h - TOP - BOT); let c = Math.max(1, Math.min(n, Math.round(Math.sqrt(n * A)))); while (c > 1 && n % c && n % c < c * .4 && Math.ceil(n / (c - 1)) === Math.ceil(n / c)) c--; cols = c; rows = Math.ceil(n / c);
    const at = l.map((_, i) => { const r = Math.floor(i / c), m = r === rows - 1 ? n - r * c : c; return { x: i % c - (m - 1) / 2, y: r - (rows - 1) / 2 }; });
    return at.sort((a, b) => Math.hypot(a.x, a.y) - Math.hypot(b.x, b.y) || Math.atan2(a.y, a.x) - Math.atan2(b.y, b.x)).map((p, i) => ({ o: l[i], ...p }));
  };
  const fit = () => Math.min(w * .95 / cols, (h - TOP - BOT) / rows, 400) / S, rest = () => Math.max(fit(), Math.min(h / 3.5, w / (w < 700 ? 2.3 : 3.6)) / S), close = () => Math.max(rest(), Math.min(h * .62, w * .74) / S);
  const cam0 = (z, c = cells[0]) => ({ x: c?.x || 0, y: (c?.y || 0) - (TOP - BOT) / 2 / (z * S), z }), home = () => ({ ...cam0(fit()), x: 0, y: -(TOP - BOT) / 2 / (fit() * S) }), zmin = () => fit() * .8, zmax = () => Math.max(5, fit() * 1.5);
  const cell = o => o.g === 'Objects' ? .74 : .8;
  const vis = () => { const z = cam.z * S; return cells.map(c => ({ ...c, x: w / 2 + (c.x - cam.x) * z, y: h / 2 + (c.y - cam.y) * z, s: z, c })); };
  const glow = (X, Y, f) => { const d = Math.hypot((X - light.x) / (w * .58), (Y - light.y) / (h * .66)); return mix(1, f, ez(cl((d - .22) / .95))); };
  let floor = .14, now = 0;
  function put(o, X, Y, s, a = 1) {
    if (s < 2 || X < -s || Y < -s || X > w + s || Y > h + s) return;
    const k = s * cell(o), b = F.born[o.id], t = b ? ez(cl((now - b) / 950)) : 0, W1 = o.a > 1 ? k : k * o.a, H1 = o.a > 1 ? k / o.a : k, l = a * glow(X, Y, floor), im = F.full[o.id], f = im?.at && s * .8 * D > 250 ? cl((now - im.at) / 380) : 0;
    if (f && f < 1) more = 1;
    if (t < 1 && F.dots.complete) { x.globalAlpha = l * .34 * (1 - t); x.drawImage(F.dots, o.k % 14 * 24 + 1, Math.floor(o.k / 14) * 24 + 1, 22, 22, X - k / 2, Y - k / 2, k, k); }
    if (t > 0) {
      const g = mix(.93, 1, t); if (s > 50) { x.globalAlpha = l * t * cl((s - 50) / 60); x.drawImage(shade, X - W1 * .66, Y - H1 * .58, W1 * 1.32, H1 * 1.36); }
      if (f < 1) { const n = Math.ceil(Math.sqrt(RINGS[o.r])), K = k * g; x.globalAlpha = l * t; x.drawImage(F.ring[o.r].pic, o.ri % n * TILE + 4, Math.floor(o.ri / n) * TILE + 4, TILE - 8, TILE - 8, X - K / 2, Y - K / 2, K, K); }
      if (f > 0) { x.globalAlpha = l * f; x.drawImage(im.pic, X - W1 / 2, Y - H1 / 2, W1, H1); }
    }
    x.globalAlpha = 1;
  }
  function words(v, a) {
    if (v.s < 150 || !a || !F.born[v.o.id] || now < F.born[v.o.id]) return; a *= Math.pow(glow(v.x, v.y, floor), 1.4) * cl((now - F.born[v.o.id]) / 900); x.globalAlpha = a * cl((v.s - 150) / 60); x.textAlign = 'center'; x.fillStyle = '#f3e7cf'; const f = cl(v.s / 16, 12, 19); x.font = `400 ${f}px Jost`;
    let t = v.o.t; while (x.measureText(t).width > v.s * .9 && t.length > 4) t = t.slice(0, -2); if (t !== v.o.t) t = t.trim() + '…'; const y = v.y + v.s * .4 * Math.min(1, 1 / v.o.a) + f * 1.35; x.fillText(t, v.x, y);
    if (v.s > 240) { x.globalAlpha = a * cl((v.s - 240) / 60); x.fillStyle = '#c2b19c'; x.font = `400 ${f * .84}px Jost`; x.fillText(v.o.av === 'SOLD' ? 'with its caretaker' : v.o.sv.length ? `from ${usd(Math.min(...v.o.sv.map(s => s[1])))}` : v.o.p ? usd(v.o.p) : '', v.x, y + f * 1.35); } x.globalAlpha = 1;
  }
  /* a flight keeps the place it is heading for steady while the size changes */
  const go2 = (b, ms, done) => { const d = Math.hypot(b.x - cam.x, b.y - cam.y) * Math.min(cam.z, b.z); aim = null; vel = [0, 0]; intro = 0; fly = { t0: 0, a: { ...cam }, b, ms: still ? 1 : ms ?? 650 + Math.min(700, Math.abs(Math.log(b.z / cam.z)) * 260 + d * 60), done }; kick(); };
  let more = 0;
  function frame(t) {
    raf = 0; if (!alive()) return; const dt = Math.min(.05, (t - last) / 1000 || .016); last = t; now = performance.now(); D = Math.min(devicePixelRatio || 1, 2); const bw = cv.clientWidth, bh = cv.clientHeight; if (!bw) return; w = bw; h = bh;
    if (cv.width !== Math.round(w * D) || cv.height !== Math.round(h * D)) { cv.width = Math.round(w * D); cv.height = Math.round(h * D); } x.setTransform(D, 0, 0, D, 0, 0); x.clearRect(0, 0, w, h); x.imageSmoothingQuality = 'high'; more = 0;
    /* the first time: hold on the centre until it is sharp, then drift back slowly while the rest arrives */
    if (intro && F.ring[0]?.ready) { const go = intro; intro = 0; if (go === 1) { fly = { t0: t + 900, a: { ...cam }, b: cam0(rest()), ms: 5200 }; } }
    if (fly) {
      fly.t0 ||= t; const u = cl((t - fly.t0) / fly.ms), e = u * u * u * (u * (u * 6 - 15) + 10), { a, b } = fly, z = Math.exp(mix(Math.log(a.z), Math.log(b.z), e)), s = u >= 1 ? 1 : Math.abs(Math.log(b.z / a.z)) > .15 ? (1 - a.z / z) / (1 - a.z / b.z) : e; cam = { x: mix(a.x, b.x, s), y: mix(a.y, b.y, s), z };
      if (u >= 1) { const d = fly.done; cam = { x: b.x, y: b.y, z: b.z }; fly = null; if (d) return d(); } more = 1;
    } else {
      if (aim) { /* eases toward the size you asked for, with the point under your hand held still */ const g = Math.log(aim.z), c = Math.log(cam.z) - g, W2 = 2 / .16, e = W2 * dt, k = 1 / (1 + e + .48 * e * e + .235 * e * e * e), m = (vz + W2 * c) * dt; vz = (vz - W2 * m) * k; const z = still ? aim.z : Math.exp(g + (c + m) * k); cam = { z, x: aim.wx - (aim.px - w / 2) / (z * S), y: aim.wy - (aim.py - h / 2) / (z * S) }; if (Math.abs(Math.log(z / aim.z)) < .0008) aim = null; more = 1; }
      if (!ptr.size) {
        if (Math.abs(vel[0]) + Math.abs(vel[1]) > .05) { cam.x -= vel[0] * dt * 60 / (cam.z * S); cam.y -= vel[1] * dt * 60 / (cam.z * S); const f = Math.pow(.94, dt * 60); vel = vel.map(v => v * f); more = 1; }
        /* the field has an edge: drift past it and it draws you gently back */
        const ax = Math.max(0, cols / 2 - w * .5 / (cam.z * S) + .3), ay = Math.max(0, rows / 2 - (h - TOP - BOT) * .5 / (cam.z * S) + .2), oy = -(TOP - BOT) / 2 / (cam.z * S), tx = cl(cam.x, -ax, ax), ty = cl(cam.y, oy - ay, oy + ay); if (!aim && Math.abs(tx - cam.x) + Math.abs(ty - cam.y) > .002) { const k = 1 - Math.exp(-dt / .13); cam.x += (tx - cam.x) * k; cam.y += (ty - cam.y) * k; more = 1; }
      }
    }
    /* the light: the middle of the screen, or wherever your hand is */
    const L = hand || [w / 2, TOP + (h - TOP - BOT) / 2]; light ||= { x: L[0], y: L[1] }; const lk = still ? 1 : 1 - Math.exp(-dt / .16); light.x += (L[0] - light.x) * lk; light.y += (L[1] - light.y) * lk; if (Math.abs(L[0] - light.x) + Math.abs(L[1] - light.y) > .6) more = 1;
    floor = mix(.4, .1, cl(Math.log(cam.z / fit()) / Math.max(.2, Math.log(rest() / fit())))); if (F.until + 950 > now) more = 1;
    const g = x.createRadialGradient(light.x, light.y, 0, light.x, light.y, Math.max(w, h) * .5); g.addColorStop(0, 'rgba(120,88,52,.2)'); g.addColorStop(1, 'rgba(120,88,52,0)'); x.fillStyle = g; x.fillRect(0, 0, w, h);
    const v0 = vis(); if (tr) {
      tr.t0 ||= t; const p = still ? 1 : cl((t - tr.t0) / 1400);
      for (const v of tr.leave) { const e = ez(cl((p - v.d * .25) / .62)); if (e >= 1) continue; const dx = v.x - w / 2, dy = v.y - h / 2, L = Math.hypot(dx, dy) || 1, R = Math.hypot(w, h) * .62; put(v.o, w / 2 + dx / L * mix(L, R + v.s, e), h / 2 + dy / L * mix(L, R + v.s, e), v.s * mix(1, .28, e)); }
      for (const v of v0) { const f = tr.from.get(v.o.id), e = ez(cl((p - (f ? .06 : .2) - cl(Math.hypot(v.x - w / 2, v.y - h / 2) / Math.hypot(w, h)) * .22) / .6)); if (f) put(v.o, mix(f.x, v.x, e), mix(f.y, v.y, e), mix(f.s, v.s, e)); else if (e > 0) put(v.o, w / 2 + (v.x - w / 2) * mix(1.5, 1, e), h / 2 + (v.y - h / 2) * mix(1.5, 1, e), v.s * mix(.15, 1, e)); words(v, cl((p - .85) / .15)); }
      if (p >= 1) tr = null; more = 1;
    } else for (const v of v0) { put(v.o, v.x, v.y, v.s); words(v, fly?.done ? 0 : 1); }
    if (!cells.length) { x.fillStyle = '#c2b19c'; x.font = '300 22px Jost'; x.textAlign = 'center'; x.fillText('Nothing by that name', w / 2, h / 2); }
    fetchNext(v0); if (!fly?.done && v0.length) { const n = v0.reduce((a, b) => Math.hypot(a.x - light.x, a.y - light.y) <= Math.hypot(b.x - light.x, b.y - light.y) ? a : b).o; if (n.id !== lit) { lit = n.id; wm.dataset.go = 'made/' + lit; $('.wt', wm).textContent = n.t; const s = `ex/${n.g === 'Light Codes' ? 'cut' : 'paint'}.mp4`, vd = $('video', wm); if (vd.getAttribute('src') !== s) { vd.src = s; still || vd.play().catch(() => { }); } } }
    if (more) kick();
  }
  const ptr = new Map;
  function change() { const old = tr ? [] : vis(); cells = lay(pick()); fly = aim = null; intro = 0; vel = [0, 0]; cam = kind === 'all' && !q && !col ? cam0(rest()) : home(); const now = new Set(cells.map(c => c.o.id)), mx = Math.hypot(w, h) / 2; tr = { t0: 0, from: new Map(old.map(v => [v.o.id, v])), leave: old.filter(v => !now.has(v.o.id)).map(v => ({ ...v, d: 1 - cl(Math.hypot(v.x - w / 2, v.y - h / 2) / mx) })) }; label(); kick(); }
  const label = () => { const n = cells.length; $$('[data-k]').forEach(b => b.setAttribute('aria-pressed', b.dataset.k === kind)); $('.cnt').textContent = `${n} ${q || col ? 'found' : kind === 'all' ? 'works, each one once' : KIND[kind]} · drag to move, scroll to come closer`; };
  const zoom = (f, px = w / 2, py = h / 2) => { if (fly?.done) return; fly = null; intro = 0; vel = [0, 0]; const k = cam.z * S; aim = { z: cl((aim?.z || cam.z) * f, zmin(), zmax()), px, py, wx: cam.x + (px - w / 2) / k, wy: cam.y + (py - h / 2) / k }; kick(); };
  on(V, 'click', e => { const k = e.target.closest('[data-k]'), z = e.target.closest('[data-z]'); if (k) { kind = k.dataset.k; change(); } if (z) zoom(+z.dataset.z); if (e.target.closest('[data-all]')) go2(home(), 1300); });
  $('#works input').oninput = e => { q = e.target.value.trim().toLowerCase(); change(); }; $('#works select').onchange = e => { col = e.target.value; change(); };
  const near = () => Math.min(h * .78, w * .8) / S / .8, open = (px, py) => { const z = cam.z * S, X = cam.x + (px - w / 2) / z, Y = cam.y + (py - h / 2) / z, c = cells.find(c => Math.abs(c.x - X) <= .5 && Math.abs(c.y - Y) <= .5); if (c) go2({ x: c.x, y: c.y, z: near() }, null, () => go('piece/' + c.o.id)); };
  let down = null; cv.onpointerdown = e => { cv.setPointerCapture(e.pointerId); ptr.set(e.pointerId, [e.offsetX, e.offsetY]); down = ptr.size === 1 ? [e.offsetX, e.offsetY] : null; vel = [0, 0]; if (!fly?.done) { fly = aim = null; intro = 0; } };
  cv.onpointermove = e => {
    if (e.pointerType === 'mouse') { hand = [e.offsetX, e.offsetY]; kick(); }
    const p = ptr.get(e.pointerId); if (!p || fly?.done) return; const n = [e.offsetX, e.offsetY]; if (ptr.size === 1) { vel = [n[0] - p[0], n[1] - p[1]]; cam.x -= vel[0] / (cam.z * S); cam.y -= vel[1] / (cam.z * S); } else { const o = [...ptr].find(a => a[0] !== e.pointerId)[1], a = Math.hypot(p[0] - o[0], p[1] - o[1]), b = Math.hypot(n[0] - o[0], n[1] - o[1]), mx = (n[0] + o[0]) / 2, my = (n[1] + o[1]) / 2, z = cl(cam.z * b / a, zmin(), zmax()), wx = cam.x + (mx - w / 2) / (cam.z * S), wy = cam.y + (my - h / 2) / (cam.z * S); cam = { z, x: wx - (mx - w / 2) / (z * S), y: wy - (my - h / 2) / (z * S) }; } ptr.set(e.pointerId, n); kick();
  };
  /* leaving toward How it is made keeps the light where it was, so the film stays about that piece */
  cv.onpointerleave = e => { if (e.pointerType !== 'mouse' || e.offsetX < 4) return; hand = null; kick(); };
  const up = e => { ptr.delete(e.pointerId); if (down && e.type === 'pointerup' && Math.hypot(e.offsetX - down[0], e.offsetY - down[1]) < 6) open(e.offsetX, e.offsetY); down = null; kick(); }; cv.onpointerup = up; cv.onpointercancel = up;
  cv.addEventListener('wheel', e => { e.preventDefault(); intro = 0; const u = e.deltaMode ? 30 : 1; if (e.ctrlKey || e.metaKey || Math.abs(e.deltaY) > Math.abs(e.deltaX)) zoom(Math.exp(-cl(e.deltaY * u, -120, 120) * (e.ctrlKey ? .012 : .0026)), e.offsetX, e.offsetY); else { aim = null; if (!fly?.done) fly = null; cam.x += e.deltaX * u / (cam.z * S); kick(); } }, { passive: false });
  on(window, 'resize', () => { w = cv.clientWidth; h = cv.clientHeight; const was = cam.z / fit(); cells = lay(pick()); if (was < 1.1) cam = home(); light = null; kick(); }); on(window, 'keydown', e => { if (e.target.matches('input,select')) return; const m = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (m) { const c = fly?.b || cam; go2({ z: c.z, x: c.x + m[0], y: c.y + m[1] }, 300); } if (e.key === '+' || e.key === '=') zoom(1.4); if (e.key === '-') zoom(.7); if (e.key === 'Enter' && document.activeElement === document.body) open(w / 2, h / 2); });
  w = cv.clientWidth; h = cv.clientHeight; cells = lay(pick()); const s = cells.find(c => c.o.id === id);
  if (s) { cam = { x: s.x, y: s.y, z: near() }; go2(cam0(rest(), s), 1300); } else if (F.seen || still) cam = cam0(rest()); else { cam = cam0(close()); intro = 1; } F.seen = true;
  label(); document.fonts.ready.then(kick); kick();
}
