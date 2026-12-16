/* ═════════ COMMISSION: the two doors, in his live words (doors.js), unchanged ═════════ */
const CPIC = { '72CAF335-30B9-412C-9FB7-6F92BA637FF8_lb9gzp': '72CAF335' }, cpic = i => `ex/${CPIC[i] || i}.webp`;
const cfoot = () => `<section class="cq"><h2>Common questions</h2><dl>${CM.COMMON.map(c => `<div><dt>${esc(c.q)}</dt><dd>${esc(c.a)}</dd></div>`).join('')}</dl></section><p class="mute hello">${CM.INQUIRE.hello} <a class="lk" href="mailto:${CM.INQUIRE.email}">Email</a></p>`;
function pCommission(door, ref) {
  const F = CM.FLOW[door], like = ID[ref], I = CM.INQUIRE;
  if (!F) {
    V.innerHTML = `<main class="cm"><div class="chd"><h1>Commission</h1><p class="mute">${I.subtitle}</p><p class="big">${esc(I.intro)}</p></div>
 <div class="doors">${CM.DOORS.map(d => `<button data-go="commission/${d.to.split('/').pop()}"><span class="dp"><img src="${cpic(d.image)}" alt="${esc(d.alt)}"></span><h2>${d.title}</h2><span class="mute">${esc(d.line)}</span></button>`).join('')}</div>
 <div class="cw"><p class="big">${esc(I.selective)}</p><p class="big">${esc(I.pull)}</p><p class="lab" style="margin-top:34px">${I.pastLabel}</p><p>${esc(I.past)}</p></div>${cfoot()}</main>`;
    return;
  }
  const [a, ...rest] = F.pictures;
  V.innerHTML = `<main class="cm"><div class="ch"><img src="${cpic(a.image)}" alt="${esc(a.alt)}"></div>
 <div class="c2"><div><h1>${F.title}</h1><p class="big">${esc(F.lead)}</p>${F.more.map(t => `<p class="mute">${esc(t)}</p>`).join('')}<ol class="cpath" aria-label="The path">${F.path.map(p => `<li>${p}</li>`).join('')}</ol></div>
 <form class="cf" novalidate>${like ? `<div class="like"><img src="${pic(like)}" alt="${esc(like.t)}"><div><p class="mute">A piece like</p><h2>${esc(like.t)}</h2><button type="button" class="lk" data-go="piece/${like.id}">Back to it</button></div></div>` : ''}
 <h2>${I.formTitle}</h2>${F.questions.map(q => `<div class="fq">${q.choices ? `<p>${esc(q.prompt)}</p>` : `<label for="q-${q.key}">${esc(q.prompt)}</label>`}${q.hint ? `<p class="mute">${esc(q.hint)}</p>` : ''}${q.choices ? `<div class="chs" role="group" aria-label="${esc(q.prompt)}">${q.choices.map(c => `<button type="button" class="tb" data-ch aria-pressed="false">${c}</button>`).join('')}</div>` : q.multiline ? `<textarea id="q-${q.key}"></textarea>` : `<input class="fi" id="q-${q.key}">`}</div>`).join('')}
 <div class="fq"><label for="q-mail">Your email</label><input class="fi" id="q-mail" type="email" autocomplete="off"></div>
 <button class="btn" type="submit">Begin the conversation</button>
 <ol class="cx" aria-label="What to expect">${CM.EXPECT.map(s => `<li><b>${s.label}</b><span class="mute">${s.sub}</span></li>`).join('')}</ol></form></div>
 <div class="cps">${rest.map(p => `<img src="${cpic(p.image)}" alt="${esc(p.alt)}" loading="lazy">`).join('')}</div>${cfoot()}</main>`;
  on(V, 'click', e => { const c = e.target.closest('[data-ch]'); if (c) { const was = c.getAttribute('aria-pressed') === 'true'; $$('[data-ch]').forEach(b => b.setAttribute('aria-pressed', b === c && !was)); } });
  $('.cf').onsubmit = e => { e.preventDefault(); toast('This is a trial, so nothing is sent.'); };
  if (like) requestAnimationFrame(() => { const f = $('.cf'); if (f) scrollTo(0, f.getBoundingClientRect().top + scrollY - 90); });
}
