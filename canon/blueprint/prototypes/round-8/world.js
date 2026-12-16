/* ═════════ ONE PLACE: the planet, the dreams and the people share the same globe, so moving between them never starts over ═════════ */

/* The 64, each as its six lines from the ground up. Two pieces can answer each other through them. */
const LINES = '111111 000000 100010 010001 111010 010111 010000 000010 111011 110111 111000 000111 101111 111101 001000 000100 100110 011001 110000 000011 100101 101001 000001 100000 100111 111001 100001 011110 010010 101101 001110 011100 001111 111100 000101 101000 101011 110101 001010 010100 110001 100011 111110 011111 000110 011000 010110 011010 101110 011101 100100 001001 001011 110100 101100 001101 011011 110110 010011 110010 110011 001100 101010 010101'.split(' ');
const TRI = { 111: 'Heaven', '000': 'Earth', 100: 'Thunder', '010': 'Water', '001': 'Mountain', '011': 'Wind', 101: 'Fire', 110: 'Lake' };
const linesOf = w => CARD[w.id] ? LINES[CARD[w.id] - 1] : null;
/* Why two pieces belong near each other. Every reason is one a person can check. */
function bonds(a, b) {
  const R = [], x = linesOf(a), y = linesOf(b);
  if (x && y) {
    if ([...x].every((c, i) => c !== y[i])) R.push([6, 'the opposite of yours among the 64']);
    else if ([...x].reverse().join('') === y) R.push([6, 'yours turned upside down, among the 64']);
    else { const s = [x.slice(0, 3), x.slice(3)].find(t => t === y.slice(0, 3) || t === y.slice(3)); if (s) R.push([2.6, `you share ${TRI[s]}, among the 64`]); }
  }
  if (a.words && b.words) { const q = a.words.map(v => v.q).filter(v => v != null && b.words.some(o => o.q === v))[0]; if (q != null) R.push([3, `you both wrote about ${Q[q].charAt(0).toLowerCase() + Q[q].slice(1)}`]); }
  if (a.at === b.at && a.at !== BALI) R.push([4, `also in ${a.at[0]}`]);
  if (a.g === b.g && !(x && y)) R.push([1.4, { Mandala: 'you both live with a mandala', Signature: 'you both live with a signature piece' }[a.g] || 'the same family of work']);
  const c = a.c.find(k => k !== 'natural' && b.c.includes(k)); if (c) R.push([1.2, `you are both drawn to ${c}`]);
  return R.sort((p, q) => q[0] - p[0]);
}
const closest = (w, n = 99) => worded().filter(o => o !== w).map(o => { const r = bonds(w, o); return { o, r, s: r.reduce((t, v) => t + v[0], 0) }; }).filter(k => k.r.length).sort((p, q) => q.s - p.s || p.o.i - q.o.i).slice(0, n);
/* the same reasons, said about two other people */
const said = t => t.replace('the opposite of yours', 'opposites').replace('yours turned upside down', 'the same lines turned upside down').replace(/^you both wrote/, 'both wrote').replace(/^you both live/, 'both live').replace(/^you are both drawn/, 'both drawn').replace(/^you share/, 'share');
const whoIs = w => w.who || PEOPLE[w.id];

/* a small sheet over the page */
function sheet(html, click) {
  document.body.insertAdjacentHTML('beforeend', `<div class="rd hi" role="dialog" aria-modal="true"><div class="sh">${html}</div></div>`);
  const el = $$('.hi').pop(), back = document.activeElement, key = e => { if (e.key === 'Escape') { e.stopPropagation(); shut(); } };
  const shut = () => { removeEventListener('keydown', key, true); el.remove(); back?.focus?.({ preventScroll: true }); };
  addEventListener('keydown', key, true);
  el.onclick = e => { if (e.target === el || e.target.closest('[data-shut]')) return shut(); click?.(e, shut, el); };
  $('textarea,input,button', el)?.focus({ preventScroll: true });
  return { el, shut };
}
function hello(w) {
  const p = whoIs(w);
  sheet(`<h2>Say hello to ${esc(p.n)}</h2><p>They see your words, your name and the piece you live with. They answer if they want to.</p><textarea aria-label="Your words to ${esc(p.n)}" style="min-height:180px"></textarea><div class="row"><button class="btn" data-send>Send</button><button class="w" data-shut>Close</button></div>`,
    (e, shut) => { if (e.target.closest('[data-send]')) { shut(); toast('This is a trial, so nothing is sent.'); } });
}
const links = p => `<div class="row lks">${p.l.map(l => `<button class="lk" data-link>${esc(l)}</button>`).join('')}</div>`;
function personBlock(w, small) {
  const p = whoIs(w);
  if (!p) return w.mine ? '' : `<div class="who"><p class="mute">They share their words here, not their name.</p></div>`;
  return `<div class="who"><h3>${esc(p.n)}</h3><p>${esc(p.does || '')}</p>${p.open ? `<p class="open">${esc(p.open)}</p>` : ''}${p.l?.length ? links(p) : ''}${w.mine ? '' : `<button class="btn line" data-hello="${w.id}">Say hello</button>`}</div>`;
}
document.addEventListener('click', e => {
  if (e.target.closest('[data-link]')) toast('A sample person, so this leads nowhere yet.');
  const h = e.target.closest('[data-hello]'); if (h) hello(ID[h.dataset.hello]);
});

/* ── reading one person's words ── */
function reader(w, l, done) {
  document.body.insertAdjacentHTML('beforeend', '<div class="rd" role="dialog" aria-modal="true"></div>');
  const el = $$('.rd').pop(), still0 = document.body.style.overflow; document.body.style.overflow = 'hidden';
  let cur = w, ls = l;
  const key = e => { if ($('.hi')) return; if (e.key === 'Escape') shut(); if (e.key === 'ArrowRight') mv(1); if (e.key === 'ArrowLeft') mv(-1); };
  const shut = () => { removeEventListener('keydown', key); el.remove(); document.body.style.overflow = still0; done?.(cur); };
  const mv = d => { cur = ls[mod(ls.indexOf(cur) + d, ls.length)]; draw(); };
  addEventListener('keydown', key);
  el.onclick = e => {
    if (e.target.closest('[data-shut]')) return shut();
    const m = e.target.closest('[data-mv]'); if (m) return mv(+m.dataset.mv);
    const o = e.target.closest('[data-sel]'); if (o) { cur = ID[o.dataset.sel]; if (!ls.includes(cur)) ls = worded(); return draw(); }
    const p = e.target.closest('[data-planet]'); if (p) { done = null; shut(); go('atlas/' + cur.id); }
    if (e.target.closest('[data-go]')) { done = null; shut(); }
  };
  const draw = () => {
    const w = cur, near = closest(w, 6); el.setAttribute('aria-label', 'The words held by ' + w.t);
    el.innerHTML = `<div class="pic"><img src="${pic(w)}" alt="${esc(w.t)}"></div><div class="txt"><h2>${esc(w.t)}</h2><p style="margin:6px 0 4px">${whereL(w)}</p><div class="row" style="margin-bottom:20px"><button class="lk" data-planet>See where on the planet</button><button class="lk" data-go="piece/${w.id}">Its own page</button></div>${w.mine ? '' : '<p class="sample" style="color:#574b3d;margin-bottom:24px">Sample words and people, to test the layout. Nobody wrote these.</p>'}
 ${w.words.map(a => `<div class="ans"><p class="lab">${esc(a.q == null ? 'In their own words' : Q[a.q])}</p><p>${esc(a.t)}</p></div>`).join('')}${personBlock(w)}
 ${near.length ? `<p class="lab" style="margin:34px 0 12px">Close to this one</p><div class="kin2">${near.map(k => `<button data-sel="${k.o.id}"><img src="${IMG(k.o)}" alt=""><span><b>${esc(whoIs(k.o)?.n || 'Someone in ' + k.o.at[0])}</b>${esc(said(k.r[0][1]))}</span></button>`).join('')}</div>` : ''}</div>
 <div class="rbar"><button class="w" data-mv="-1">Before</button><button class="w" data-shut>Close</button><button class="w" data-mv="1">Next</button></div>`;
    el.scrollTop = 0; $('.txt', el).scrollTop = 0; $('[data-shut]', el).focus({ preventScroll: true });
  };
  draw();
}

/* ── the place itself ── */
let world = null, yours = null;
function pWorld(face, id) {
  V.innerHTML = `<main id="world" data-face="${face}"><div class="orb"><div class="globe"></div><svg class="leads"></svg><div class="mk"></div>
 <div class="gctl"><button class="w" data-z="1.9">Closer</button><button class="w" data-z=".526">Further</button><button class="w" data-home>Whole planet</button><span class="lab">Sample places</span></div>
 <div class="cap"><p class="big here"></p><p class="mute herex"></p><button class="lk" data-there>Go there on the planet</button></div></div>
 <aside class="pan" aria-live="polite"></aside>
 <section class="wall"><div class="wh"><h1>The dream board</h1><button class="btn" data-go="give">Put words into your piece</button></div>
 <div class="row wf"><div class="row" role="group" aria-label="Show"><button class="tb" data-view="words">Dreams</button><button class="tb" data-view="art">Art</button><button class="tb" data-view="people">People</button></div>
 <select class="fi" data-q aria-label="Question"><option value="-1">Every question</option>${Q.map((x, i) => `<option value="${i}">${x}</option>`).join('')}</select><select class="fi" data-p aria-label="Place"></select><input class="fi" type="search" placeholder="Find a word" aria-label="Find a word"></div>
 <p class="sample smp">Sample words and people</p><div class="near"></div><div class="board"></div><p class="sample" style="margin-top:30px">Sample words and people, invented to test this page</p></section></main>`;
  const M = $('#world'), pan = $('.pan'), mk = $('.mk'), svg = $('.leads'), B = $('.board'), wall = $('.wall'), near = $('.near');
  let view = 'words', q = -1, place = '', find = '', sel = null, city = null, seen = '', hot = null;
  const byC = new Map; W.forEach(w => { byC.has(w.at[0]) || byC.set(w.at[0], []); byC.get(w.at[0]).push(w); }); byC.forEach(l => l.sort((a, b) => !!b.words - !!a.words));
  const cs = [...byC].map(([n, l]) => ({ n, l, p: l[0].at }));
  mk.innerHTML = cs.map(c => `<button class="city" data-city="${esc(c.n)}">${esc(c.n)}</button>`).join('') + cs.map((c, i) => c.l.slice(0, c.l.length > 30 ? 24 : 12).map(w => `<button class="th" data-sel="${w.id}" data-c="${i}" aria-label="${esc(w.t)}, ${esc(c.n)}" hidden></button>`).join('')).join('');
  const lay = cs.map((c, i) => gather(Math.min(c.l.length, c.l.length > 30 ? 24 : 12), i + 3)), ce = $$('.city', mk), te = cs.map((c, i) => $$(`.th[data-c="${i}"]`, mk));
  const planet = () => M.dataset.face === 'atlas';
  const g = globe($('.orb .globe'), 'atlas', W, {
    at: ID[id]?.at, after() {
      const bx = mk.clientWidth, by = mk.clientHeight, z = g.zoom(), P = planet(), boxes = [], inV = []; let L = '';
      const hi = hot || sel, join = hi ? (hi.words ? closest(hi, 5).map(k => k.o) : P ? kin(hi, 6) : []) : [], lit = new Set(join.map(o => o.at[0])); if (hi) lit.add(hi.at[0]);
      cs.forEach((c, i) => {
        const p = g.project(c.p[2], c.p[3]), vis = p && p[2] > .12 && p[0] > -60 && p[0] < bx + 60 && p[1] > -60 && p[1] < by + 60; c.pp = p; if (vis) inV.push(c);
        const gap = cs.reduce((m, o) => o !== c && o.pp && p ? Math.min(m, Math.hypot(o.pp[0] - p[0], o.pp[1] - p[1])) : m, 1e9), show = P && (vis && z > 2.6 && gap > 120 || vis && z > 5), sz = cl(24 + z * 6, 38, (c.n === 'Bali' ? 62 : 78) * (bx < 600 ? .68 : 1));
        te[i].forEach((t, k) => {
          t.hidden = !show; if (!show) return; if (!t.firstChild) t.innerHTML = `<img src="${IMG(ID[t.dataset.sel])}" alt="">`;
          const o = lay[i][k], tm = still ? 0 : performance.now() / 1000 * o.v + o.f, sp = sz * 1.04, u = g.near(c.p[2], c.p[3], (o.x * sp + Math.cos(tm) * 3) / p[3], -(o.y * sp + Math.sin(tm) * 2.2) / p[3]), x = u[0], y = u[1], ss = sz * o.s * Math.max(.3, Math.min(1, u[2] * 1.15));
          t.style.opacity = cl((u[2] - .04) / .2); t.style.pointerEvents = u[2] < .15 ? 'none' : ''; if (u[2] < .02) return;
          t.style.width = t.style.height = ss + 'px'; t.style.transform = `translate(${x - ss / 2}px,${y - ss / 2}px)`; L += `<line x1="${p[0]}" y1="${p[1]}" x2="${x}" y2="${y}" stroke="#e2ac68" stroke-opacity=".3"/>`;
        });
      });
      /* names: the ones that matter now are placed first, the rest where there is room */
      cs.map((c, i) => [lit.has(c.n) ? 0 : 1, c, i]).sort((a, b) => a[0] - b[0]).forEach(([far, c, i]) => {
        const p = c.pp, lab = ce[i], wd = c.n.length * 7 + 20, show = !!te[i][0] && !te[i][0].hidden; let ok = inV.includes(c) && (P || c.l.some(w => w.words));
        const ly = show ? p[1] + Math.max(...lay[i].map(o => o.y * 1.04 + o.s / 2)) * cl(24 + z * 6, 38, c.n === 'Bali' ? 62 : 78) + 8 : p ? p[1] - 4 : 0;
        if (ok) { const b = [p[0] + (show ? -wd / 2 : 6), ly, wd, 24]; if (b[0] + wd > bx - 4 || boxes.some(o => b[0] < o[0] + o[2] && b[0] + b[2] > o[0] && b[1] < o[1] + o[3] && b[1] + b[3] > o[1])) ok = false; else { boxes.push(b); lab.style.transform = `translate(${b[0]}px,${b[1]}px)`; } }
        lab.hidden = !ok; lab.classList.toggle('lit', !far);
      });
      if (hi) { const p = g.project(hi.at[2], hi.at[3]); if (p) join.forEach(o => { if (o.at !== hi.at) L += `<path d="${g.arc([hi.at[2], hi.at[3]], [o.at[2], o.at[3]])}" fill="none" stroke="#ffd79a" stroke-opacity="${z > 3 ? .4 : .85}" stroke-width="${z > 3 ? 1 : 1.5}"/>`; }); }
      svg.innerHTML = L; const key = inV.map(c => c.n).sort().join(); if (P && !sel && key !== seen) { seen = key; list(inV); }
    }
  });
  /* ── beside the planet ── */
  function list(inV) {
    const c = city && byC.get(city), l = (c || inV.flatMap(c => c.l)).slice().sort((a, b) => !!b.words - !!a.words || a.i - b.i), n = l.filter(w => w.words).length;
    pan.innerHTML = `<div><h2>${city ? esc(city) : 'In view'}</h2>${n ? `<button class="lk" data-dreams>${city ? `Read the dreams from ${esc(city)}` : 'Read the dreams'}</button>` : ''}</div><div>${l.slice(0, city ? 200 : 24).map(w => `<button class="li" data-sel="${w.id}"><img src="${IMG(w)}" alt="" loading="lazy"><span><b>${esc(w.t)}</b><span>${w.words ? (whoIs(w) ? `<i>${esc(whoIs(w).n)}.</i> ` : '') + esc(w.words[0].t) : esc(whereL(w))}</span></span></button>`).join('')}</div>`;
  }
  function choose(w, fly = 1) {
    sel = w; city = null; const k = w.words ? closest(w, 5).map(k => [k.o, said(k.r[0][1])]) : kin(w, 6).map(o => [o, why(w, o)]);
    pan.innerHTML = `<div class="row" style="justify-content:space-between"><button class="lk" data-back>All in view</button>${w.words ? '<button class="w" data-turn>Turn it over</button>' : ''}</div>${flipCard(w)}<div><h3>${esc(w.t)}</h3><p class="mute">${whereL(w)}</p></div><div class="row">${w.words ? `<button class="lk" data-among>Read it among the dreams</button>` : ''}<button class="lk" data-go="piece/${w.id}">Its own page</button></div>${w.words ? personBlock(w) : ''}${w.words && !w.mine ? '<p class="sample">Sample words and person</p>' : ''}${k.length ? `<p class="lab">Close to this one</p><div>${k.map(([o, r]) => `<button class="li" data-sel="${o.id}"><img src="${IMG(o)}" alt=""><span><b>${esc(o.words && whoIs(o)?.n || o.t)}</b><span>${esc(r)}</span></span></button>`).join('')}</div>` : ''}`;
    pan.scrollTop = 0; if (w.words) setTimeout(() => $('.pan .flip')?.classList.add('on'), still ? 0 : 1300); if (fly) g.flyTo(w.at[2], w.at[3], w.at === BALI ? 7 : 8); g.kick();
  }
  /* ── the wall ── */
  const hit = w => w.words.filter(a => (q < 0 || a.q === q) && (!find || (a.t + ' ' + (whoIs(w)?.n || '') + ' ' + (whoIs(w)?.does || '')).toLowerCase().includes(find)));
  const there = w => { hot = w; const z = 1.08; g.flyTo(w.at[2], w.at[3], z); $('.here').textContent = whoIs(w) ? `${whoIs(w).n}, ${w.at[0]}` : w.at[0]; $('.herex').textContent = w.t; $('[data-there]').hidden = false; };
  const rest = () => { hot = null; $('.here').textContent = place || 'Every light is a piece someone lives with'; $('.herex').textContent = place ? '' : 'Touch a city to read what lives there.'; $('[data-there]').hidden = !place; };
  const places = () => { $('[data-p]').innerHTML = `<option value="">Everywhere</option>${[...new Set(worded().map(w => w.at[0]))].sort().map(c => `<option ${c === place ? 'selected' : ''}>${c}</option>`).join('')}`; };
  function draw() {
    places(); $$('[data-view]').forEach(b => b.setAttribute('aria-pressed', b.dataset.view === view)); B.className = 'board ' + view;
    let l = worded().filter(w => (!place || w.at[0] === place) && hit(w).length), why2 = new Map;
    if (view === 'people') {
      if (yours) { const k = closest(yours); k.forEach(x => why2.set(x.o, x.r[0][1])); const r = new Map(k.map((x, i) => [x.o, i])); l = l.filter(w => w !== yours).sort((a, b) => (r.get(a) ?? 99) - (r.get(b) ?? 99)); }
      else l = l.slice().sort((a, b) => !!whoIs(b) - !!whoIs(a));
      near.innerHTML = yours ? `<img src="${IMG(yours)}" alt=""><p class="big">Closest to ${esc(yours.t)} first</p><button class="lk" data-yours>Choose another</button><button class="lk" data-noyours>Show everyone</button>` : `<p class="big">Find the people your piece is close to</p><button class="btn line" data-yours>Which piece is yours?</button>`;
    } else near.innerHTML = '';
    near.hidden = view !== 'people';
    B.innerHTML = l.map((w, i) => {
      const a = hit(w)[0], p = whoIs(w);
      if (view === 'people') return `<article data-w="${w.id}" class="pr" style="--i:${Math.min(i, 10)}"><button class="pi" data-open="${w.id}" aria-label="Read the words in ${esc(w.t)}"><img src="${IMG(w)}" alt="${esc(w.t)}" loading="lazy"></button><div>${why2.has(w) ? `<p class="bond">${esc(why2.get(w).replace(/^./, c => c.toUpperCase()))}</p>` : ''}<h3>${esc(p?.n || 'Someone')}</h3><p class="mute">${esc(w.at[0])}, with ${esc(w.t)}</p>${p ? `<p>${esc(p.does || '')}</p>${p.open ? `<p class="open">${esc(p.open)}</p>` : ''}${p.l?.length ? links(p) : ''}${w.mine ? '' : `<button class="lk" data-hello="${w.id}">Say hello</button>`}` : `<p>They share their words, not their name.</p><button class="lk" data-open="${w.id}">Read them</button>`}</div></article>`;
      return `<article data-w="${w.id}"><button class="flip dc" data-open="${w.id}" aria-label="Read the words in ${esc(w.t)}"><span class="x" style="transition-delay:${Math.min(i * 55, 600)}ms"><span class="f"><img src="${IMG(w)}" alt="${esc(w.t)}" loading="lazy"></span><span class="b paper"><span class="lab">${esc(a.q == null ? 'In their own words' : Q[a.q])}</span><p style="white-space:pre-line">${esc(a.t)}</p><i>${w.words.length > 1 ? `Read all ${w.words.length} answers` : 'Read it'}</i></span></span></button><div class="dcap"><span>${esc(w.t)}</span><span>${esc(p ? p.n + ', ' : '')}${esc(w.at[0])}</span></div></article>`;
    }).join('') || '<p class="big">Nothing matches that yet.</p>';
    if (view === 'words') requestAnimationFrame(() => requestAnimationFrame(() => $$('.dc').forEach(c => c.classList.add('on'))));
  }
  function pickYours() {
    const start = [...worded().map(w => w.id), ...W.map(w => w.id)], uniq = [...new Set(start)];
    const { el, shut } = sheet(`<h2>Which piece is yours?</h2><input class="fi" type="search" placeholder="Find by name" aria-label="Find by name" style="width:100%;margin:14px 0"><div class="pick big8"></div><div class="row" style="margin-top:14px"><button class="w" data-shut>Close</button></div>`, e => {
      const b = e.target.closest('[data-mine]'); if (!b) return; yours = ID[b.dataset.mine]; try { localStorage.setItem('ar-yours', yours.id); } catch { } shut(); view = 'people'; draw(); if (yours.words || yours.at !== BALI) there(yours); else { hot = yours; g.flyTo(10, 60, 1); } wall.scrollTo({ top: 0 });
    });
    const f = t => { $('.pick', el).innerHTML = uniq.map(i => ID[i]).filter(w => w.t.toLowerCase().includes(t)).slice(0, 32).map(w => `<button data-mine="${w.id}" aria-label="${esc(w.t)}" title="${esc(w.t)}"><img src="${IMG(w)}" alt=""></button>`).join(''); };
    $('input', el).oninput = e => f(e.target.value.trim().toLowerCase()); f('');
  }
  /* ── moving between the two, the same planet all along ── */
  function to(face, i) {
    const was = M.dataset.face, w = ID[i]; M.dataset.face = face; g.kick(); setTimeout(() => g.kick(), 950);
    wall.inert = face === 'atlas'; pan.inert = face !== 'atlas';
    if (face === 'atlas') { const t = w || (was !== face ? hot : null); hot = null; if (t) choose(t); else { sel = null; seen = ''; if (place && was !== face) { city = place; const p = byC.get(city)[0].at; g.flyTo(p[2], p[3], 8); list([]); } else if (was !== face) { city = null; g.flyTo(12, g.lng?.() ?? 100, 1); } } }
    else {
      const t = w || sel; sel = null; if (i === 'people') view = 'people'; if (city) place = city; city = null; draw();
      if (t) there(t); else { rest(); const p = place && byC.get(place)?.[0].at; g.flyTo(p ? p[2] : 12, p ? p[3] : 60, 1.04); }
      if (t?.words) { const a = $(`[data-w="${t.id}"]`); if (a) wall.scrollTop += a.getBoundingClientRect().top - wall.getBoundingClientRect().top - (wall.clientHeight - a.offsetHeight) / 2; if (w && was === face) reader(w, worded(), there); }
    }
  }
  on(V, 'click', e => {
    const d = k => e.target.closest(`[data-${k}]`); let m;
    if (m = d('city')) { const c = m.dataset.city, p = byC.get(c)[0].at; if (planet()) { sel = null; city = c; g.flyTo(p[2], p[3], 8); return list([]); } place = place === c ? '' : c; draw(); rest(); wall.scrollTo({ top: 0, behavior: 'smooth' }); g.flyTo(p[2], p[3], 1.08); return; }
    if ((m = d('sel')) && planet()) return choose(ID[m.dataset.sel]);
    if (m = d('z')) { city = null; g.zoomBy(+m.dataset.z); }
    if (d('home')) { city = null; sel = null; seen = ''; g.flyTo(10, 100, 1); }
    if (d('back')) { sel = null; seen = ''; g.kick(); }
    if (d('turn') || d('flip') && planet()) $('.pan .flip')?.classList.toggle('on');
    if (d('among')) { go('dreams/' + sel.id); }
    if (d('dreams')) go('dreams'); if (d('there')) go(hot ? 'atlas/' + hot.id : 'atlas');
    if (m = d('view')) { view = m.dataset.view; draw(); wall.scrollTo({ top: 0 }); }
    if (d('yours')) pickYours(); if (d('noyours')) { yours = null; hot = null; try { localStorage.removeItem('ar-yours'); } catch { } draw(); rest(); }
    if (m = d('open')) { const w = ID[m.dataset.open]; there(w); reader(w, $$('article').map(b => ID[b.dataset.w]), there); }
  });
  const over = e => { const a = e.target.closest('article'); if (a && a.dataset.w !== B.h) { B.h = a.dataset.w; there(ID[B.h]); } };
  let wait = 0; wall.addEventListener('scroll', () => { /* on a phone the planet follows what you are reading */
    if (M.clientWidth > 900 || planet() || $('.rd')) return; clearTimeout(wait); wait = setTimeout(() => { if (wall.scrollTop < 40 || !B.isConnected || planet()) return; const b = wall.getBoundingClientRect(), y = b.top + b.height * .45, a = $$('article', B).map(a => { const r = a.getBoundingClientRect(); return [Math.abs((r.top + r.bottom) / 2 - y), a]; }).sort((p, q) => p[0] - q[0])[0]; if (a && a[1].dataset.w !== B.h) { B.h = a[1].dataset.w; there(ID[B.h]); } }, 160);
  }, { passive: true });
  B.addEventListener('pointerover', over); B.addEventListener('focusin', over);
  $('[data-q]').onchange = e => { q = +e.target.value; draw(); }; $('[data-p]').onchange = e => { place = e.target.value; draw(); rest(); const p = place && byC.get(place)[0].at; if (p) g.flyTo(p[2], p[3], 1.08); }; $('.wall input').oninput = e => { find = e.target.value.trim().toLowerCase(); draw(); };
  world = { to }; off.push(() => { world = null; });
  draw(); rest(); wall.inert = face === 'atlas'; pan.inert = face !== 'atlas';
  if (face === 'atlas') { if (ID[id]) setTimeout(() => world && choose(ID[id]), still ? 0 : 700); }
  else { if (id === 'people') { view = 'people'; draw(); } g.flyTo(12, 60, 1.04); if (ID[id]?.words) { there(ID[id]); reader(ID[id], worded(), there); } }
}
