/* ═════════ A WALL: one piece or several, each drawn at its true size ═════════ */
/* Sizes a piece offers: its own, then larger ones its series is already made in. Custom comes last. */
const FURN = { living: 95, bedroom: 126, dining: 92, hallway: 92, office: 92, teahouse: 50, terrace: 58, garden: 40, lobby: 62 };
const sizesFor = w => sizeless(w) ? [GUESS[w.id] || 120] : choices(w).filter(c => !c[3]).map(c => parseInt(c[0])).filter(Boolean);
const newItem = w => ({ w, cm: Math.max(...sizesFor(w)), cus: false, x: 0, y: 150 });
let wallNow = [];

function pRoom(id, rk) {
  const first = ID[id] || ID['UL-102'];
  let items = wallNow.some(i => i.w === first) ? wallNow : [newItem(first)];
  let sel = items.find(i => i.w === first), r = ROOMS.find(x => x.k === rk) || ROOMS[first.g === 'Signature' ? 0 : 3];
  let eve = 0, own = null, fam = first.g, tab = 'room', moved = false;

  V.innerHTML = `<main id="wall"><div class="stage"><div class="rm"><img class="bg" alt=""><div class="hung"></div></div></div>
  <aside class="pn"><div class="tabs" role="tablist"><button role="tab" data-tab="room">Room</button><button role="tab" data-tab="art">Art</button></div>
  <div class="tp" data-p="room"><ul class="rl">${ROOMS.map(o => `<li data-room="${o.k}"><button class="nm" data-r="${o.k}">${o.n}</button><span><button class="tb" data-r="${o.k}" data-e="0" aria-label="${o.n} by day">Day</button><button class="tb" data-r="${o.k}" data-e="1" aria-label="${o.n} in the evening">Evening</button></span></li>`).join('')}</ul>
  <button class="tb" data-own>Use your own wall</button><label class="sl ownw" hidden><span>How wide is it?</span><b class="owc"></b><input type="range" min="120" max="900" value="350" aria-label="Width of your wall in centimetres"></label><input type="file" accept="image/*" hidden></div>
  <div class="tp" data-p="art"><div class="cur"></div><select class="fi" aria-label="Family">${Object.entries(KIND).filter(k => k[0] !== 'Objects').map(([k, n]) => `<option value="${k}">${n}</option>`).join('')}</select><p class="mute hint">Tap to hang it. Tap again to take it down.</p><div class="pick"></div></div></aside></main>`;

  const stage = $('.stage'), rm = $('.rm'), hung = $('.hung');
  const src = () => r === own ? own.url : `room/${r.k}-${eve ? 'evening' : 'day'}.jpg`;
  const dim = i => i.w.a >= 1 ? [i.cm, i.cm / i.w.a] : [i.cm * i.w.a, i.cm];
  const pic = w => w.id === 'SIG-112' ? 'ex/SIG-112-0.webp' : IMG(w);

  /* spaced along the wall; a second row only when one will not hold them */
  function arrange(list) {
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

  function draw() {
    const keep = new Set;
    items.forEach(i => {
      let el = i.el && i.el.parentNode === hung ? i.el : null;
      if (!el) { el = i.el = document.createElement('div'); el.className = 'hang new'; el.innerHTML = `<img src="${pic(i.w)}" alt="${esc(i.w.t)}" draggable="false">`; hung.append(el); drag(i, el); setTimeout(() => el.classList.remove('new'), 40); }
      keep.add(el); const [w, h] = dim(i);
      Object.assign(el.style, { width: w * r.pc * 100 + '%', height: h * r.pc * 150 + '%', left: 50 + i.x * r.pc * 100 + '%', top: (r.fl - i.y * r.pc * 1.5) * 100 + '%' });
      el.classList.toggle('sel', i === sel && items.length > 1 && tab === 'art');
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
      const half = r.wd / 2; i.x = cl(d[2] + mx / b.width / r.pc, -half, half); i.y = cl(d[3] - my / b.height / (r.pc * 1.5), 20, 400); draw();
    };
    el.onpointerup = el.onpointercancel = () => { const was = d; d = null; el.style.transition = ''; if (was) { sel = i; if (!was[4]) tab = 'art'; ui(); draw(); } };
  }

  function current() {
    const i = sel, s = sizesFor(i.w);
    $('.cur').innerHTML = `<p class="on">${items.length > 1 ? `${items.length} on the wall` : 'On the wall'}</p>${items.map((o, n) => `<div class="it${o === i ? ' act' : ''}"><button class="nm" data-sel="${n}">${esc(o.w.t)}</button>${items.length > 1 ? `<button class="tb" data-down="${n}">Take down</button>` : ''}</div>${o === i ? `<div class="szs">${sizeless(o.w) ? `<button class="tb" data-cm="${s[0]}" aria-pressed="${!o.cus}">Size not on record</button>` : s.map(c => `<button class="tb" data-cm="${c}" aria-pressed="${!o.cus && c === o.cm}">${c} cm</button>`).join('')}<button class="tb" data-cus aria-pressed="${o.cus}">Custom</button></div>${o.cus ? `<label class="sl"><span>How big?</span><b class="cv">${o.cm} cm</b><input type="range" class="cr" min="${Math.min(cmin(o.w), CMAX - 10)}" max="${CMAX}" step="5" value="${o.cm}" aria-label="Custom size in centimetres"></label>` : ''}${sizeless(o.w) && !o.cus ? `<p class="mute">Drawn at ${o.cm} cm, which is a guess.</p>` : ''}` : ''}`).join('')}<div class="acts">${moved && items.length > 1 ? '<button class="tb" data-even>Space them evenly</button>' : ''}<button class="tb" data-open>Open this piece</button></div>`;
    const cr = $('.cr'); if (cr) cr.oninput = e => { i.cm = +e.target.value; $('.cv').textContent = i.cm + ' cm'; if (!moved) arrange(items); draw(); };
  }
  function picks() { $('.pick').innerHTML = W.filter(o => o.g === fam).map(o => `<button data-w="${o.id}" title="${esc(o.t)}" aria-label="${esc(o.t)}"><img src="${IMG(o)}" alt="" loading="lazy"></button>`).join(''); }
  function ui() {
    $$('[data-tab]').forEach(b => b.setAttribute('aria-selected', b.dataset.tab === tab)); $$('[data-p]').forEach(p => p.hidden = p.dataset.p !== tab);
    $$('[data-room]').forEach(l => l.classList.toggle('act', l.dataset.room === r.k)); $$('[data-e]').forEach(b => b.setAttribute('aria-pressed', b.dataset.r === r.k && +b.dataset.e === eve));
    $('[data-own]').setAttribute('aria-pressed', r === own); $('.ownw').hidden = r !== own; $('select').value = fam; current();
    $$('[data-w]').forEach(b => b.setAttribute('aria-pressed', items.some(i => i.w.id === b.dataset.w)));
  }
  function place() { /* a smaller wall may not hold them all at true size */
    let lost = 0; while (items.length > 1 && !arrange(items)) { const k = items.findLastIndex(i => i !== sel); items.splice(k, 1); lost++; }
    if (items.length === 1) arrange(items); if (lost) toast(`This wall holds ${items.length} at their true size`);
  }
  function setRoom(o) {
    const same = r === o; r = o; const old = $('.bg'), n = document.createElement('img'); n.className = 'bg'; n.alt = '';
    n.onload = () => { n.style.clipPath = 'inset(0 100% 0 0)'; old.after(n); void n.offsetWidth; n.style.clipPath = 'inset(0 0 0 0)'; if (!same) { place(); draw(); ui(); } setTimeout(() => $$('.bg').slice(0, -1).forEach(b => b.remove()), still ? 0 : 950); };
    n.src = src(); ui();
  }
  function toggle(w) {
    const k = items.findIndex(i => i.w === w);
    if (k >= 0) { if (items.length === 1) return toast('Hang another one first, then take this down'); const gone = items.splice(k, 1)[0]; if (gone === sel) sel = items[Math.max(0, k - 1)]; arrange(items); }
    else {
      const it = newItem(w), s = sizesFor(w).sort((a, b) => b - a); let ok = false;
      for (const c of s) { it.cm = c; if (arrange([...items, it])) { ok = true; break; } }
      if (!ok) { arrange(items); draw(); return toast('This wall is full at true size. Try a bigger room, or take one down.'); }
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
    if (m = d('down')) toggle(items[+m.dataset.down].w);
    if (m = d('cm')) { const was = [sel.cm, sel.cus]; sel.cm = +m.dataset.cm; sel.cus = false; if (!moved && !arrange(items)) { [sel.cm, sel.cus] = was; arrange(items); toast('Too wide beside the others on this wall'); } ui(); draw(); }
    if (d('cus') && !sel.cus) { sel.cus = true; sel.cm = cl(Math.round(bigOf(sel.w) * 1.5 / 5) * 5, Math.min(cmin(sel.w), CMAX - 10), CMAX); if (!moved) arrange(items); ui(); draw(); }
    if (d('even')) { if (!arrange(items)) toast('They do not fit in a row here'); ui(); draw(); }
    if (d('open')) go('piece/' + sel.w.id);
    if (d('own')) $('input[type=file]').click();
  });
  $('select').onchange = e => { fam = e.target.value; picks(); ui(); };
  $('input[type=file]').onchange = e => { const f = e.target.files[0]; if (!f) return; own = { k: 'own', n: 'Your own wall', url: URL.createObjectURL(f), wd: 350, pc: 1 / 350, fl: .87 }; $('.owc').textContent = '3.5 m'; setRoom(own); };
  $('.ownw input').oninput = e => { own.wd = +e.target.value; own.pc = 1 / own.wd; $('.owc').textContent = (own.wd / 100).toFixed(1) + ' m'; place(); draw(); };
  on(window, 'resize', () => { if (!moved) { place(); draw(); } });
  items.forEach(i => i.el = null); $('.bg').src = src(); picks(); place(); ui(); draw(); scrollTo(0, 0);
}
