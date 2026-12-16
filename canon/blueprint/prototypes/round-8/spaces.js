/* ═════════ SPACES: you arrive inside one. The others wait along the foot, each with its piece already up ═════════ */
function hungIn(w, r, eve) { const cm = Math.max(...sizesFor(w)), [a, b] = w.a >= 1 ? [cm, cm / w.a] : [cm * w.a, cm], floor = FURN[r.k] ?? 60, ceil = r.fl / (r.pc * 1.5) - 12, y = Math.min(Math.max(150 - b / 2, floor), Math.max(floor * .6, ceil - b)) + b / 2; return `<img class="bg" src="room/${r.k}-${eve ? 'evening' : 'day'}.jpg" alt="${r.n}"><img class="pc" src="${pic(w)}" alt="${esc(w.t)}" style="width:${a * r.pc * 100}%;top:${(r.fl - y * r.pc * 1.5) * 100}%">`; }
const HOLDS = { terrace: 'SIG-112', garden: 'UL-137', teahouse: 'UL-114', living: 'UL-102', bedroom: 'MAN-005', dining: 'MAN-017', hallway: 'UL-146', office: 'LC-103', lobby: 'SIG-106', outside: 'SIG-107' };
/* his own photograph, outdoors, closes the row */
const OUT = { k: 'outside', n: 'Outside', photo: 'ex/SIG-107-0.webp' };
function pSpaces(k, id) {
  const PL = [...ROOMS, OUT]; let r = PL.find(o => o.k === k) || PL[0], w = ID[id] || ID[HOLDS[r.k]], own = !!ID[id] && id !== HOLDS[r.k], eve = 0, from = 1, busy = null;
  V.innerHTML = `<main id="space"><div class="walk"></div><div class="sf"><div class="sn"><button class="nm3" data-go="piece/${w.id}"></button><button class="lk" data-try>Try other pieces here</button><button class="lk" data-ev></button></div>
 <div class="film" role="group" aria-label="Spaces">${PL.map(o => `<button data-sp="${o.k}"><span class="rm2">${o.photo ? `<img class="bg" src="${o.photo}" alt="${o.n}">` : hungIn(ID[HOLDS[o.k]], o, 0)}</span><span class="nm2">${o.n}</span></button>`).join('')}</div></div></main>`;
  const box = $('.walk');
  const frame = n => { if (n.classList.contains('ph')) return; const p = $('.pc', n), H = box.clientHeight, h = n.offsetHeight, c = p.offsetTop, sp = (h - H) / 2, off = cl(H * .44 - (H / 2 + c - h / 2), -sp, sp); n.style.top = H / 2 + off + 'px'; };
  const show = how => {
    const n = document.createElement('div'); n.className = r.photo ? 'rm3 ph' : 'rm3'; n.innerHTML = r.photo ? `<img class="soft" src="${r.photo}" alt=""><img class="pt" src="${r.photo}" alt="${esc(w.t)}, outdoors">` : hungIn(w, r, eve);
    const me = busy = {}, old = $$('.rm3', box), im = $('img', n), put = () => {
      if (!box.isConnected || busy !== me) return; box.append(n); frame(n); const T = 'translate(-50%,-50%) ';
      const done = () => old.forEach(o => o.remove()); if (still) return done();
      if (how === 'light') n.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 1600, easing: 'ease-in-out' }).onfinish = done;
      else if (!old.length) n.animate([{ opacity: 0, transform: T + 'scale(1.14)' }, { opacity: 1, offset: .4 }, { opacity: 1, transform: T + 'scale(1)' }], { duration: 2200, easing: 'cubic-bezier(.16,.8,.2,1)' });
      else { /* you walk on: the room you leave slides past as the next one comes */
        const d = from; n.animate([{ opacity: 0, transform: `translate(calc(-50% + ${d * 9}cqw),-50%) scale(1.07)` }, { opacity: 1, offset: .5 }, { opacity: 1, transform: T + 'scale(1)' }], { duration: 1150, easing: 'cubic-bezier(.2,.8,.2,1)' }).onfinish = done;
        old.forEach(o => o.animate([{ transform: T + 'scale(1)' }, { transform: `translate(calc(-50% - ${d * 7}cqw),-50%) scale(1.05)` }], { duration: 1150, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'forwards' }));
      }
    }; im.complete ? put() : im.onload = put;
    $$('[data-sp]').forEach(b => { const o = b.dataset.sp === r.k; b.setAttribute('aria-pressed', o); if (o) side(b); });
    const nm = $('.nm3'); nm.textContent = w.t; nm.dataset.go = 'piece/' + w.id; $('[data-ev]').textContent = eve ? 'By day' : 'In the evening'; $('[data-ev]').hidden = $('[data-try]').hidden = !!r.photo;
    path = `spaces/${r.k}/${w.id}`; try { history.replaceState(null, '', '#' + path.replace(/\//g, '--')); } catch { }
  };
  const walk = o => { if (o === r) return; from = PL.indexOf(o) > PL.indexOf(r) ? 1 : -1; r = o; w = own && !r.photo ? w : ID[HOLDS[r.k]]; show(); }, mv = d => walk(PL[mod(PL.indexOf(r) + d, PL.length)]);
  on(window, 'resize', () => $$('.walk .rm3').forEach(frame));
  on(V, 'click', e => { const s = e.target.closest('[data-sp]'); if (s) walk(PL.find(o => o.k === s.dataset.sp)); if (e.target.closest('[data-ev]')) { eve = eve ? 0 : 1; show('light'); } if (e.target.closest('[data-try]')) go(`room/${w.id}/${r.k}`); });
  on(window, 'keydown', e => { if (e.key === 'ArrowRight') mv(1); if (e.key === 'ArrowLeft') mv(-1); });
  let x0 = null, quiet = 0; box.onpointerdown = e => { x0 = e.clientX; }; box.onpointerup = e => { if (x0 !== null && Math.abs(e.clientX - x0) > 50) mv(e.clientX < x0 ? 1 : -1); x0 = null; };
  box.addEventListener('wheel', e => { e.preventDefault(); const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY, t = performance.now(); if (Math.abs(d) < 12 || t < quiet) { if (t < quiet && Math.abs(d) > 4) quiet = Math.max(quiet, t + 160); return; } quiet = t + 1150; mv(d > 0 ? 1 : -1); }, { passive: false });
  show();
}
