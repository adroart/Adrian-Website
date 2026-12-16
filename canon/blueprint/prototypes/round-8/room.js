/* ═════════ A WALL: one piece or several, each drawn at its true size ═════════ */
/* Sizes a piece offers: its own, then larger ones its series is already made in. Custom comes last. */
const FURN = { living: 95, bedroom: 126, dining: 92, hallway: 92, office: 92, teahouse: 50, terrace: 58, garden: 40, lobby: 62 };
const sizesFor = w => sizeless(w) ? [GUESS[w.id] || 120] : choices(w).filter(c => !c[3]).map(c => parseInt(c[0])).filter(Boolean);
const newItem = w => ({ w, cm: Math.max(...sizesFor(w)), cus: false, x: 0, y: 150 });
let wallNow = [];

/* photos of their own rooms: kept in this browser only, never sent anywhere */
const mineRooms = (() => {
  let mem = [], db = null;
  const open = () => db ||= new Promise((ok, no) => { const q = indexedDB.open('ar-rooms', 1); q.onupgradeneeded = () => q.result.createObjectStore('r', { keyPath: 'id' }); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); });
  const run = async (how, f) => { const d = await open(); return new Promise((ok, no) => { const t = d.transaction('r', how), q = f(t.objectStore('r')); t.oncomplete = () => ok(q.result); t.onerror = () => no(t.error); }); };
  const bare = o => { const c = { ...o }; delete c.url; return c; };
  return {
    async all() {
      try { const l = await run('readonly', s => s.getAll()); mem = l.map(o => mem.find(x => x.id === o.id) || Object.assign(o, { url: URL.createObjectURL(o.blob) })); } catch { /* private window: they last until the page closes */ }
      return mem.sort((a, b) => b.id - a.id);
    },
    async put(o) { if (!mem.includes(o)) mem.unshift(o); try { await run('readwrite', s => s.put(bare(o))); } catch { } },
    async drop(o) { mem = mem.filter(x => x !== o); try { await run('readwrite', s => s.delete(o.id)); } catch { } },
  };
})();
/* a photo, made no larger than a wall needs */
async function readPhoto(f) {
  const b = await createImageBitmap(f, { imageOrientation: 'from-image' }), k = Math.min(1, 2400 / Math.max(b.width, b.height)), c = document.createElement('canvas');
  c.width = Math.round(b.width * k); c.height = Math.round(b.height * k); c.getContext('2d').drawImage(b, 0, 0, c.width, c.height);
  const blob = await new Promise(ok => c.toBlob(ok, 'image/jpeg', .88));
  return { id: Date.now(), k: 'own', n: 'Your own wall', blob, url: URL.createObjectURL(blob), iw: c.width, ih: c.height, z: 1, px: 0, py: 0, full: 350, wd: 350, fl: .5 };
}

function pRoom(id, rk) {
  const first = ID[id] || ID['UL-102'];
  let items = wallNow.some(i => i.w === first) ? wallNow : [newItem(first)];
  let sel = items.find(i => i.w === first), r = ROOMS.find(x => x.k === rk) || ROOMS[first.g === 'Signature' ? 0 : 3];
  let eve = 0, own = null, fam = first.g, tab = 'room', moved = false;

  V.innerHTML = `<main id="wall"><div class="stage"><div class="rm"><img class="bg" alt=""><div class="hung"></div></div></div>
  <aside class="pn"><div class="tabs" role="tablist"><button role="tab" data-tab="room">Room</button><button role="tab" data-tab="art">Art</button></div>
  <div class="tp" data-p="room"><ul class="rl">${ROOMS.map(o => `<li data-room="${o.k}"><button class="nm" data-r="${o.k}">${o.n}</button><span><button class="tb" data-r="${o.k}" data-e="0" aria-label="${o.n} by day">Day</button><button class="tb" data-r="${o.k}" data-e="1" aria-label="${o.n} in the evening">Evening</button></span></li>`).join('')}</ul>
  <div class="ownr"><h3>Your own rooms</h3><div class="mine"></div><div class="ownw" hidden><label class="sl"><span>Crop</span><b class="ozv"></b><input type="range" class="oz" min="1" max="5" step=".01" aria-label="Crop the photo closer"></label><label class="sl"><span>Wall width in view</span><b class="owc"></b><input type="range" class="ow" min="100" max="1000" step="5" aria-label="Width of the wall in the picture, in centimetres"></label><p class="mute hint">Drag the photo to move it. Scroll or pinch to crop.</p><button class="tb" data-forget>Remove this photo</button></div></div><input type="file" accept="image/*" hidden></div>
  <div class="tp" data-p="art"><div class="cur"></div><select class="fi" aria-label="Family">${Object.entries(KIND).filter(k => k[0] !== 'Objects').map(([k, n]) => `<option value="${k}">${n}</option>`).join('')}</select><p class="mute hint">Tap to hang it. Tap again, or drag it off the wall, to put it away.</p><div class="pick"></div></div></aside></main>`;

  const stage = $('.stage'), rm = $('.rm'), hung = $('.hung');
  const src = () => r === own ? own.url : `room/${r.k}-${eve ? 'evening' : 'day'}.jpg`;
  const dim = i => i.w.a >= 1 ? [i.cm, i.cm / i.w.a] : [i.cm * i.w.a, i.cm];
  const pic = w => w.id === 'SIG-112' ? 'ex/SIG-112-0.webp' : IMG(w);

  /* spaced along the wall; a second row only when one will not hold them */
  function arrange(list) {
    if (!list.length) return true;
    const gap = list.length > 1 ? 16 : 0, usable = Math.min(r.wd * .96, stage.clientWidth / rm.clientWidth / r.pc * .94);
    const floor = FURN[r.k] ?? 60, ceil = r === own ? 1e4 : r.fl / (r.pc * 1.5) - 12, wide = l => l.reduce((s, i) => s + dim(i)[0], 0) + gap * (l.length - 1), tall = l => Math.max(...l.map(i => dim(i)[1]));
    let rows = [list];
    if (list.length > 1 && wide(list) > usable) {
      rows = [[], []];
      [...list].sort((a, b) => dim(b)[0] - dim(a)[0]).forEach(i => (wide(rows[0]) <= wide(rows[1]) ? rows[0] : rows[1]).push(i));
      rows.sort((a, b) => tall(a) - tall(b));
    }
    const H = rows.reduce((s, l) => s + tall(l), 0) + gap * (rows.length - 1);
    const ok = rows.every(l => wide(l) <= usable) && floor + H <= ceil;
    if (!ok && list.length > 1) return false;
    let y = r === own ? (r.fl - .46) / (r.pc * 1.5) - H / 2 : Math.min(Math.max(150 - H / 2, floor), Math.max(floor * .6, ceil - H));
    for (const l of rows) {
      const h = tall(l); let x = -wide(l) / 2;
      l.forEach(i => { const w = dim(i)[0]; i.x = x + w / 2; i.y = y + h / 2; x += w + gap; });
      y += h + gap;
    }
    moved = false; return true;
  }

  /* own photo: cover the wall, then crop and slide it. Everything on the wall is glued to it. */
  function photo() {
    if (!own || r !== own) return; own.pc = own.z / own.full; own.wd = own.full / own.z;
    const a = own.iw / own.ih, w = (a > 1.5 ? a / 1.5 : 1) * own.z, h = (a > 1.5 ? 1 : 1.5 / a) * own.z;
    own.px = cl(own.px, -(w - 1) / 2, (w - 1) / 2); own.py = cl(own.py, -(h - 1) / 2, (h - 1) / 2);
    $$('.bg').forEach(b => b.dataset.own && Object.assign(b.style, { width: w * 100 + '%', height: h * 100 + '%', left: 50 - w * 50 + own.px * 100 + '%', top: 50 - h * 50 + own.py * 100 + '%', maxWidth: 'none' }));
    const see = stage.clientWidth / rm.clientWidth / own.pc; $('.oz').value = own.z; $('.ozv').textContent = own.z < 1.02 ? 'Whole photo' : own.z.toFixed(1) + ' times'; $('.ow').value = see; $('.owc').textContent = (see / 100).toFixed(1) + ' m';
  }
  const slide = (dx, dy) => { const x = own.px, y = own.py; own.px += dx; own.py += dy; photo(); items.forEach(i => { i.x += (own.px - x) / own.pc; i.y -= (own.py - y) / (own.pc * 1.5); }); draw(); };
  const crop = z => { const k = own.z; own.z = cl(z, 1, 5); own.px *= own.z / k; own.py *= own.z / k; const x = own.px, y = own.py; photo(); items.forEach(i => { i.x += (own.px - x) / own.pc; i.y -= (own.py - y) / (own.pc * 1.5); }); draw(); save(); };
  let st; const save = () => { const o = own; clearTimeout(st); st = setTimeout(() => o && mineRooms.put(o), 400); };
  async function shelf() {
    const l = await mineRooms.all(), m = $('.mine'); if (!m) return;
    m.innerHTML = l.map(o => `<button data-mine="${o.id}" aria-label="Your room, added ${new Date(o.id).toLocaleDateString()}" aria-pressed="${r === o}"><img src="${o.url}" alt=""></button>`).join('') + `<button class="addr" data-own>${l.length ? 'Add another photo' : 'Add a photo of your room'}</button>`;
    $$('[data-mine]').forEach(b => b.onclick = () => { const o = l.find(x => x.id === +b.dataset.mine); if (o !== r) { own = o; setRoom(o); } });
  }
  async function take(f) { if (!f) return; try { const o = await readPhoto(f); await mineRooms.put(o); own = o; tab = 'room'; setRoom(o); shelf(); } catch { toast('That file would not open as a photo. Try a JPG or PNG.'); } }

  function draw() {
    const keep = new Set;
    items.forEach(i => {
      let el = i.el && i.el.parentNode === hung ? i.el : null;
      if (!el) { el = i.el = document.createElement('div'); el.className = 'hang new'; el.innerHTML = `<img src="${pic(i.w)}" alt="${esc(i.w.t)}" draggable="false">`; hung.append(el); drag(i, el); setTimeout(() => el.classList.remove('new'), 40); }
      keep.add(el); const [w, h] = dim(i);
      Object.assign(el.style, { width: w * r.pc * 100 + '%', height: h * r.pc * 150 + '%', left: 50 + i.x * r.pc * 100 + '%', top: (r.fl - i.y * r.pc * 1.5) * 100 + '%' });
    });
    [...hung.children].forEach(e => { if (!keep.has(e)) e.remove(); });
    wallNow = items;
  }

  function drag(i, el) {
    let d = null;
    el.onpointerdown = e => { el.setPointerCapture(e.pointerId); d = [e.clientX, e.clientY, i.x, i.y, 0]; };
    el.onpointermove = e => {
      if (!d) return; const b = rm.getBoundingClientRect(), mx = e.clientX - d[0], my = e.clientY - d[1];
      if (!d[4] && Math.hypot(mx, my) < 5) return; d[4] = 1; moved = true; el.style.transition = 'none';
      const half = r.wd / 2; i.x = cl(d[2] + mx / b.width / r.pc, -half, half); i.y = cl(d[3] - my / b.height / (r.pc * 1.5), r === own ? -600 : 20, r === own ? 600 : 400);
      const g = stage.getBoundingClientRect(); d[5] = e.clientX < g.left + 6 || e.clientX > g.right - 6 || e.clientY < g.top + 6 || e.clientY > g.bottom - 6; el.classList.toggle('off', d[5]); draw();
    };
    el.onpointerup = el.onpointercancel = () => { const was = d; d = null; el.style.transition = ''; el.classList.remove('off'); if (!was) return; if (was[5]) { i.x = was[2]; i.y = was[3]; return away(i); } sel = i; if (!was[4]) tab = 'art'; ui(); draw(); };
  }

  function away(i) {
    const k = items.indexOf(i); if (k < 0) return; items.splice(k, 1); if (sel === i) sel = items[Math.max(0, k - 1)] || null; if (!moved) arrange(items); ui(); draw();
    toast(i.w.t + ' is off the wall', 'Put it back', () => { items.splice(k, 0, i); sel = i; if (!moved) arrange(items); ui(); draw(); });
  }
  function current() {
    if (!sel) { $('.cur').innerHTML = '<p class="on">The wall is empty. Choose a piece below.</p>'; return; }
    const i = sel, s = sizesFor(i.w);
    $('.cur').innerHTML = `<p class="on">${items.length > 1 ? `${items.length} on the wall` : 'On the wall'}</p>${items.map((o, n) => `<div class="it${o === i ? ' act' : ''}"><button class="nm" data-sel="${n}">${esc(o.w.t)}</button></div>${o === i ? `<div class="szs">${sizeless(o.w) ? `<button class="tb" data-cm="${s[0]}" aria-pressed="${!o.cus}">Size not on record</button>` : s.map(c => `<button class="tb" data-cm="${c}" aria-pressed="${!o.cus && c === o.cm}">${c} cm</button>`).join('')}<button class="tb" data-cus aria-pressed="${o.cus}">Custom</button></div>${o.cus ? `<label class="sl"><span>How big?</span><b class="cv">${o.cm} cm</b><input type="range" class="cr" min="${Math.min(cmin(o.w), CMAX - 10)}" max="${CMAX}" step="5" value="${o.cm}" aria-label="Custom size in centimetres"></label>` : ''}${sizeless(o.w) && !o.cus ? `<p class="mute">Drawn at ${o.cm} cm, which is a guess.</p>` : ''}` : ''}`).join('')}<div class="acts">${moved ? `<button class="tb" data-even>${items.length > 1 ? 'Space them evenly' : 'Back to the middle'}</button>` : ''}<button class="tb" data-open>Open this piece</button></div>`;
    const cr = $('.cr'); if (cr) cr.oninput = e => { i.cm = +e.target.value; $('.cv').textContent = i.cm + ' cm'; if (!moved) arrange(items); draw(); };
  }
  function picks() { $('.pick').innerHTML = W.filter(o => o.g === fam).map(o => `<button data-w="${o.id}" title="${esc(o.t)}" aria-label="${esc(o.t)}"><img src="${IMG(o)}" alt="" loading="lazy"></button>`).join(''); }
  function ui() {
    $$('[data-tab]').forEach(b => b.setAttribute('aria-selected', b.dataset.tab === tab)); $$('[data-p]').forEach(p => p.hidden = p.dataset.p !== tab);
    $$('[data-room]').forEach(l => l.classList.toggle('act', l.dataset.room === r.k)); $$('[data-e]').forEach(b => b.setAttribute('aria-pressed', b.dataset.r === r.k && +b.dataset.e === eve));
    $$('[data-mine]').forEach(b => b.setAttribute('aria-pressed', r === own && +b.dataset.mine === own.id)); $('.ownw').hidden = r !== own; stage.classList.toggle('mv', r === own); $('select').value = fam; current();
    $$('[data-w]').forEach(b => b.setAttribute('aria-pressed', items.some(i => i.w.id === b.dataset.w)));
  }
  function place() { /* a smaller wall may not hold them all at true size */
    let lost = 0; while (items.length > 1 && !arrange(items)) { const k = items.findLastIndex(i => i !== sel); items.splice(k, 1); lost++; }
    if (items.length === 1) arrange(items); if (lost) toast(`This wall holds ${items.length} at their true size`);
  }
  function setRoom(o) {
    const same = r === o; r = o; const old = $('.bg'), n = document.createElement('img'); n.className = 'bg'; n.alt = ''; if (o === own) n.dataset.own = 1;
    n.onload = () => { n.style.clipPath = 'inset(0 100% 0 0)'; old.after(n); void n.offsetWidth; n.style.clipPath = 'inset(0 0 0 0)'; photo(); if (!same) { place(); draw(); ui(); } setTimeout(() => $$('.bg').slice(0, -1).forEach(b => b.remove()), still ? 0 : 950); };
    n.src = src(); ui();
  }
  function toggle(w) {
    const k = items.findIndex(i => i.w === w);
    if (k >= 0) return away(items[k]);
    {
      const it = newItem(w), s = sizesFor(w).sort((a, b) => b - a); let ok = false;
      if (moved && items.length) { /* leave the others where they were put; find room beside them */
        const half = Math.min(r.wd, stage.clientWidth / rm.clientWidth / r.pc) / 2 * .96, R = Math.max(...items.map(i => i.x + dim(i)[0] / 2)) + 16, L = Math.min(...items.map(i => i.x - dim(i)[0] / 2)) - 16;
        for (const c of s) { it.cm = c; const a = dim(it)[0]; if (R + a <= half) it.x = R + a / 2; else if (L - a >= -half) it.x = L - a / 2; else continue; it.y = items[0].y; items.push(it); sel = it; ui(); draw(); return; }
      }
      for (const c of s) { it.cm = c; if (arrange([...items, it])) { ok = true; break; } }
      if (!ok) { arrange(items); draw(); return toast('This wall is full at true size. Try a bigger room, or put one away.'); }
      items.push(it); sel = it;
    }
    ui(); draw();
  }

  on(V, 'click', e => {
    const d = s => e.target.closest(`[data-${s}]`); let m;
    if (m = d('tab')) { tab = m.dataset.tab; ui(); draw(); }
    if (m = d('r')) { if (m.dataset.e) eve = +m.dataset.e; setRoom(ROOMS.find(o => o.k === m.dataset.r)); }
    if (m = d('w')) toggle(ID[m.dataset.w]);
    if (m = d('sel')) { sel = items[+m.dataset.sel]; ui(); draw(); }
    if (d('forget') && own) { const o = own; mineRooms.drop(o).then(shelf); own = null; setRoom(ROOMS[3]); toast('Photo removed', 'Put it back', () => mineRooms.put(o).then(shelf)); }
    if (m = d('cm')) { const was = [sel.cm, sel.cus]; sel.cm = +m.dataset.cm; sel.cus = false; if (!moved && !arrange(items)) { [sel.cm, sel.cus] = was; arrange(items); toast('Too wide beside the others on this wall'); } ui(); draw(); }
    if (d('cus') && !sel.cus) { sel.cus = true; sel.cm = cl(Math.round(bigOf(sel.w) * 1.5 / 5) * 5, Math.min(cmin(sel.w), CMAX - 10), CMAX); if (!moved) arrange(items); ui(); draw(); }
    if (d('even')) { if (!arrange(items)) toast('They do not fit in a row here'); ui(); draw(); }
    if (d('open')) go('piece/' + sel.w.id);
    if (d('own')) $('input[type=file]').click();
  });
  $('select').onchange = e => { fam = e.target.value; picks(); ui(); };
  $('input[type=file]').onchange = e => { take(e.target.files[0]); e.target.value = ''; };
  stage.ondragover = e => e.preventDefault(); stage.ondrop = e => { e.preventDefault(); take(e.dataTransfer.files[0]); };
  $('.oz').oninput = e => crop(+e.target.value);
  $('.ow').oninput = e => { own.full = +e.target.value * own.z * rm.clientWidth / stage.clientWidth; photo(); if (!moved) place(); draw(); save(); };
  /* on your own photo: drag the wall to slide it, scroll or pinch to crop */
  const fing = new Map;
  stage.onpointerdown = e => { if (r !== own || e.target.closest('.hang')) return; stage.setPointerCapture(e.pointerId); fing.set(e.pointerId, [e.clientX, e.clientY]); };
  stage.onpointermove = e => {
    const p = fing.get(e.pointerId); if (!p || r !== own) return; const b = rm.getBoundingClientRect(), n = [e.clientX, e.clientY];
    if (fing.size === 1) slide((n[0] - p[0]) / b.width, (n[1] - p[1]) / b.height);
    else { const o = [...fing].find(f => f[0] !== e.pointerId)[1]; crop(own.z * Math.hypot(n[0] - o[0], n[1] - o[1]) / (Math.hypot(p[0] - o[0], p[1] - o[1]) || 1)); }
    fing.set(e.pointerId, n); moved = true; save();
  };
  stage.onpointerup = stage.onpointercancel = e => { if (fing.delete(e.pointerId)) ui(); };
  stage.addEventListener('wheel', e => { if (r !== own) return; e.preventDefault(); crop(own.z * Math.exp(-cl(e.deltaY, -120, 120) * (e.ctrlKey ? .012 : .002))); }, { passive: false });
  on(window, 'keydown', e => { if ((e.key === 'Delete' || e.key === 'Backspace') && sel && !e.target.matches('input,select')) away(sel); });
  on(window, 'resize', () => { photo(); if (!moved) { place(); draw(); } });
  items.forEach(i => i.el = null); $('.bg').src = src(); picks(); place(); ui(); draw(); scrollTo(0, 0);
  shelf().then(async () => { if (rk !== 'own') return; const l = await mineRooms.all(); if (l[0] && $('.mine')) { own = l[0]; setRoom(own); } });
}
