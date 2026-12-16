/* ═════════ TWO WAYS TO HAVE A PIECE ═════════
   This very one, now: only when it has a recorded size and a counted original, with the place it is.
   Or one begun for you: the other sizes, then Custom. The buttons show the difference; nothing explains it. */
const COUNTED = { 'UL-102': { s: '90 cm', at: 'at a shop in Canggu, Bali' } };
function waysOf(w) {
  const all = choices(w), c = COUNTED[w.id], sold = w.av === 'SOLD';
  if (w.sv.length) { const now = c && all.find(o => o[0] === c.s); return { now: now && { p: now[1], s: c.s, at: c.at, sure: 1 }, make: all.filter(o => o !== now) }; }
  const one = all[0];
  return { now: sold ? null : { p: one[1], s: w.cm ? w.cm + ' cm' : '', at: c?.at || '', sure: !!c && !!w.cm }, make: all.slice(1) };
}
function buyBox(w, K, n, size) {
  const now = K.now;
  return `${now ? `<button class="one ${now.sure ? 'yes' : ''}" data-one><img src="${IMG(w)}" alt=""><span><b>${now.sure ? 'Buy this one' : 'Confirm availability'}</b><small>${[now.s, now.at].filter(Boolean).join(', ') || 'Size not on record'}</small></span><em>${now.p ? usd(now.p) : ''}</em></button>` : ''}
 ${K.make.length ? `<div class="mk3"><div class="sizes">${K.make.map((c, i) => `<button data-size="${i}" aria-pressed="${i === size}"><span>${c[0]}</span><span>${c[1] ? usd(c[1]) : c[3] ? '' : 'On request'}</span></button>`).join('')}<label class="cust" hidden><span class="row"><span>How big?</span><b></b></span><input type="range" min="${cmin(w)}" max="${CMAX}" step="5" value="${Math.min(CMAX, Math.round(bigOf(w) * 1.6 / 5) * 5)}" aria-label="Custom size in centimetres"></label></div>
 <button class="begin" data-begin><video src="ex/${w.g === 'Light Codes' ? 'cut' : 'paint'}.mp4" muted loop playsinline ${still ? '' : 'autoplay'} aria-hidden="true"></video><span><b>Begin yours</b><small></small></span><em></em></button></div>` : ''}
 <button class="lk" data-go="commission/personal/${w.id}">Commission a piece like this</button>`;
}

/* choosing a size that is not made yet returns the piece to its lines, then paints it, under your eyes */
const lineOf = (() => {
  const C = {};
  return src => C[src] ||= new Promise(ok => {
    const im = new Image; im.onload = () => {
      const k = 760 / Math.max(im.naturalWidth, im.naturalHeight), w = Math.round(im.naturalWidth * k), h = Math.round(im.naturalHeight * k), a = document.createElement('canvas'); a.width = w; a.height = h;
      const x = a.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0, w, h); const d = x.getImageData(0, 0, w, h), s = d.data, g = new Float32Array(w * h);
      for (let i = 0; i < g.length; i++) g[i] = (s[i * 4] * .3 + s[i * 4 + 1] * .59 + s[i * 4 + 2] * .11) * s[i * 4 + 3] / 255;
      const o = x.createImageData(w, h);
      for (let y = 1; y < h - 1; y++) for (let X = 1; X < w - 1; X++) {
        const i = y * w + X, gx = g[i - w + 1] + 2 * g[i + 1] + g[i + w + 1] - g[i - w - 1] - 2 * g[i - 1] - g[i + w - 1], gy = g[i + w - 1] + 2 * g[i + w] + g[i + w + 1] - g[i - w - 1] - 2 * g[i - w] - g[i - w + 1], v = Math.hypot(gx, gy);
        o.data[i * 4] = 243; o.data[i * 4 + 1] = 231; o.data[i * 4 + 2] = 207; o.data[i * 4 + 3] = Math.max(0, Math.min(255, (v - 70) * 1.15));
      }
      x.putImageData(o, 0, 0); ok({ im, a });
    }; im.src = src;
  });
})();
let birth = 0;
async function beginIt(w, src) {
  const art = $('.hero .art'), sky = $('.sky'); if (still || !art || scrollY > 60) return; const me = ++birth, { im, a } = await lineOf(src); if (me !== birth || !art.isConnected || scrollY > 60) return;
  $('.born', art)?.remove(); const c = document.createElement('canvas'), D = Math.min(2, devicePixelRatio || 1), H = Math.min(art.clientHeight, art.clientWidth / w.a), Wd = H * w.a; c.className = 'born'; c.width = Wd * D; c.height = H * D; c.style.width = Wd + 'px'; c.style.height = H + 'px'; art.append(c); sky.classList.add('making');
  const x = c.getContext('2d'), R = Math.hypot(c.width, c.height) / 2, ring = r => { x.beginPath(); x.arc(c.width / 2, c.height / 2, Math.max(.01, r), 0, 7); }; let t0 = 0;
  const end = () => { if (me === birth) sky.classList.remove('making'); c.remove(); };
  requestAnimationFrame(function f(t) {
    if (!c.isConnected) return; if (me !== birth || scrollY > 60) return end(); t0 ||= t; const p = (t - t0) / 3400; if (p >= 1) return end();
    const l = ez(cl(p / .42)), q = ez(cl((p - .36) / .6)); x.clearRect(0, 0, c.width, c.height);
    x.save(); ring(R * l); x.clip(); x.globalAlpha = 1 - .5 * q; x.drawImage(a, 0, 0, c.width, c.height); x.restore();
    if (q > 0) { x.save(); ring(R * q); x.clip(); x.drawImage(im, 0, 0, c.width, c.height); x.restore(); }
    requestAnimationFrame(f);
  });
}
