/* Mahden Town: the scroll tour. The town (town.js) is drawn on a canvas fixed behind the page; this file walks the
   character to the building of the panel you are reading, runs the clock from 7:00 to 21:30, and drives each panel's
   scroll-linked arrival and exit (the CSS reads --e and --x). No libraries. */

/* ?focus=security, ml-ai, front-end, back-end or software-engineering: links from the old filter keep working.
   That discipline's projects are hung first in the gallery. */
{ let want = ''; try { want = new URLSearchParams(location.search).get('focus') || ''; } catch (e) {}
  const gal = document.querySelector('.t-wall .gal');
  if (want && gal) { const hit = [...gal.querySelectorAll('.card')].filter(c => c.dataset.cat.split(' ').includes(want));
    hit.reverse().forEach(c => gal.prepend(c)); } }

/* reduced motion: the tour respects the device's setting, and the first panel says so with a way to see the animations
   anyway. The choice is kept in this browser and read by the script in the page head. */
{ const note = document.getElementById('motion-note');
  if (note && matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const on = document.documentElement.classList.contains('sc');
    note.innerHTML = on ? 'Animations are on, although your device asks for less motion. <button type="button">Turn them off</button>'
      : 'Animations are off because your device asks for less motion. <button type="button">Play them anyway</button>';
    note.hidden = false;
    note.querySelector('button').addEventListener('click', () => {
      try { on ? localStorage.removeItem('tour-motion') : localStorage.setItem('tour-motion', 'on'); location.reload(); }
      catch (e) { note.textContent = 'This browser does not let the page save that choice.'; }
    });
  } }

{
const ctl = window.__townCtl;
const chs = [...document.querySelectorAll('.ch')];
const timeEl = document.getElementById('time'), phaseEl = document.getElementById('phase');
const btnX = document.getElementById('explore'), btnX2 = document.getElementById('explore2');
const canvas = document.getElementById('town-canvas');
const root = document.documentElement;
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
const glowAt = h => {
  const stops = [[7, [255, 209, 102]], [13, [255, 214, 120]], [17, [255, 168, 76]], [18.8, [255, 122, 54]], [20.5, [255, 233, 166]]];
  for (let i = 0; i < stops.length - 1; i++) if (h <= stops[i + 1][0]) return mix(stops[i][1], stops[i + 1][1], ss(stops[i][0], stops[i + 1][0], h));
  return stops[stops.length - 1][1];
};
const phaseOf = h => h < 11 ? 'Morning' : h < 14 ? 'Midday' : h < 17 ? 'Afternoon' : h < 19.6 ? 'Golden hour' : h < 21 ? 'Evening' : 'Night';
let active = null, ticking = false;

function frame() {
  ticking = false;
  const mid = scrollY + innerHeight / 2;
  const cs = chs.map(c => ({ el: c, y: c.offsetTop + c.offsetHeight / 2, h: +c.dataset.hour, place: c.dataset.place }));
  let h = cs[0].h;
  if (mid >= cs[cs.length - 1].y) h = cs[cs.length - 1].h;
  else for (let i = 0; i < cs.length - 1; i++) if (mid >= cs[i].y && mid < cs[i + 1].y) { h = cs[i].h + (cs[i + 1].h - cs[i].h) * (mid - cs[i].y) / (cs[i + 1].y - cs[i].y); break; }
  const near = cs.reduce((a, b) => Math.abs(b.y - mid) < Math.abs(a.y - mid) ? b : a);
  if (near.place !== active && !document.body.classList.contains('explore')) { active = near.place; ctl.walkToPlace && ctl.walkToPlace(active); }
  const narrow = innerWidth <= 760;
  ctl.shiftX = narrow ? 0 : near.el.classList.contains('l') ? 0.2 : near.el.classList.contains('r') ? -0.2 : 0;
  ctl.shiftY = narrow && !near.el.classList.contains('intro') ? 0.22 : 0;
  ctl.night = ss(19.3, 21, h);
  ctl.sunset = ss(16.2, 18.6, h) * (1 - ss(19.2, 21, h));
  const hh = Math.floor(h), mm = Math.floor((h - hh) * 60);
  timeEl.textContent = String(hh).padStart(2, '0') + ':' + String(mm - mm % 5).padStart(2, '0');
  phaseEl.textContent = phaseOf(h);
  root.style.setProperty('--sun', 'rgb(' + glowAt(h).join(',') + ')');
  document.body.classList.toggle('is-night', h >= 20);
}
addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(frame); } }, { passive: true });
addEventListener('resize', frame);

// panels rise in as their chapter arrives
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches && !window.__motionForced;

// free explore mode
const toChapter = { about: 'about', ai: 'thesis', languages: 'skills', frontend: 'skills', backend: 'skills', databases: 'skills', cloud: 'skills', projects: 'projects', experience: 'experience', certs: 'certifications', contact: 'contact', board: 'intro' };
const main = document.querySelector('main'), pop = document.getElementById('xpop'), popSay = document.getElementById('xpop-say');
function setExplore(on) {
  document.body.classList.toggle('explore', on);
  ctl.explore = on;
  main.inert = on;   // the hidden panels can't be tabbed into while exploring
  root.classList.toggle('xlock', on);   // and the page doesn't scroll under the town: there's nothing to scroll to
  btnX.setAttribute('aria-pressed', String(on));
  btnX.textContent = on ? 'Back to the tour' : 'Explore freely';
  if (on) canvas.focus({ preventScroll: true }); else { showPop(null); active = null; frame(); }
}
/* explore mode: the building you're standing at pops up beside you, its panel already pinned, stamped and hung,
   and goes away when you walk off. It sits on the side of the screen away from you, and the camera eases you clear */
let popCh = null, popT = 0;
function showPop(id) {
  const ch = id && ctl.explore ? toChapter[id] || 'intro' : null;
  if (ch === popCh) return;
  popCh = ch;
  clearTimeout(popT);
  if (!ch) {
    ctl.popX = ctl.popY = 0;
    pop.classList.remove('show');
    popSay.textContent = '';
    popT = setTimeout(() => { pop.hidden = true; pop.replaceChildren(); }, reduce ? 0 : 250);
    return;
  }
  const src = document.getElementById(ch).querySelector('.pw'), pw = src.cloneNode(true);
  pw.querySelectorAll('#explore2, .motion-note').forEach(n => n.remove());   // they only work on the tour itself
  [pw, ...pw.querySelectorAll('[id]')].forEach(n => n.removeAttribute('id'));
  pw.style.removeProperty('top');
  pw.style.setProperty('--e', 1); pw.style.setProperty('--x', 0);
  pw.querySelectorAll('[data-k]').forEach(n => { n.style.setProperty('--c', 1); n.classList.add('on'); n.classList.remove('idle'); });
  pw.querySelectorAll('[data-r]').forEach(n => n.style.setProperty('--p', 1));
  pw.querySelectorAll('[data-count]').forEach(n => { n.textContent = (n.dataset.pre || '') + n.dataset.count + (n.dataset.post || ''); });
  const narrow = innerWidth <= 760, left = !narrow && (ctl.sx ?? .5) > .5, title = (pw.querySelector('h1, h2') || {}).textContent || '';
  pop.className = 'xpop ' + (narrow ? 'low' : left ? 'left' : 'right') + (src.matches('.wide, .t-wall') ? ' wide' : '');
  pop.setAttribute('aria-label', title);
  pop.replaceChildren(pw);
  pop.hidden = false;
  pop.scrollTop = 0;
  const g = pw.querySelector('.gal'), nav = pw.querySelector('.galnav');
  if (g && nav) popGallery(g, nav);
  ctl.popX = narrow ? 0 : left ? .2 : -.2; ctl.popY = narrow ? .22 : 0;
  popSay.textContent = title;
  requestAnimationFrame(() => requestAnimationFrame(() => pop.classList.add('show')));
}
function popGallery(g, nav) {
  const [prev, next] = nav.querySelectorAll('button');
  const upd = () => { const max = g.scrollWidth - g.clientWidth; nav.hidden = max < 4; prev.disabled = g.scrollLeft < 4; next.disabled = g.scrollLeft > max - 4; };
  const go = d => { const c = g.querySelector('.card'); g.scrollBy({ left: d * (c ? c.offsetWidth + parseFloat(getComputedStyle(g).columnGap || 0) : g.clientWidth), behavior: reduce ? 'auto' : 'smooth' }); };
  prev.addEventListener('click', () => go(-1));
  next.addEventListener('click', () => go(1));
  g.addEventListener('scroll', upd, { passive: true });
  requestAnimationFrame(upd);
}
// a link to another part of the page leaves explore mode, so the page can take you there
pop.addEventListener('click', e => { if (e.target.closest('a[href^="#"]')) setExplore(false); });
btnX.addEventListener('click', () => setExplore(!ctl.explore));
btnX2.addEventListener('click', () => setExplore(true));
addEventListener('keydown', e => { if (e.key === 'Escape' && ctl.explore) setExplore(false); });
ctl.onNear = showPop;
ctl.onOpen = id => { if (ctl.explore) showPop(id); };
frame();
}

/* scroll-scrubbed motion: see the CSS note. Each panel's --e and --x ease toward the scroll position (a fifth of the
   way each frame), so wheel steps still look smooth */
{
const root = document.documentElement, clamp = v => v < 0 ? 0 : v > 1 ? 1 : v;
const gal = document.querySelector('.t-wall .gal'), galNav = document.querySelector('.galnav');
const wall = gal && gal.closest('.pw'), galSec = wall && wall.closest('.ch');
/* gallery on screens too narrow for every frame: the section grows by the row's overflow, the panel stays on screen
   (sticky) while you scroll through that extra length, and the scroll slides the frames to the left, so every project
   comes past. Each frame is hung as it slides in. With reduced motion it stays a row you swipe or step through. */
const H = { on: false, D: 0, T: 0, lead: 0, travel: 0, top: 0, p: -1 };
const hsMeasure = () => {
  if (!galSec) return;
  if (H.head) H.head.forEach(e => { e.style.opacity = ''; }); H.a = -1;
  galSec.classList.remove('hs'); galSec.style.minHeight = ''; wall.style.top = '';
  H.D = gal.scrollWidth - gal.clientWidth;
  H.on = root.classList.contains('sc') && H.D > 4;
  if (!H.on) return;
  galSec.classList.add('hs');
  const vh = innerHeight, cs = getComputedStyle(galSec), h = wall.offsetHeight, pan = wall.querySelector('.panel');
  // where the pinned panel sits: its heading clear of the top bar (12px from the top once the review strip has
  // scrolled away), centred if the whole panel fits under the bar; if not, the frames and labels come first and the
  // bottom shelf is what goes below the screen. If even the frames and labels cannot fit (a phone on its side),
  // it stays the swipe row with arrow buttons.
  const bar = document.querySelector('.bar'), barBot = bar ? 12 + Math.max(0, ...[...bar.children].map(e => e.offsetHeight)) + 4 : 0;
  // layout offsets, which ignore the panel's scroll animation (it may be mid-rise while this runs)
  const headTop = pan.offsetTop + pan.firstElementChild.offsetTop, galTop = pan.offsetTop + gal.offsetTop, galBot = galTop + gal.offsetHeight;
  if (galBot - galTop > vh - 12 - barBot) { H.on = false; galSec.classList.remove('hs'); return; }
  const Tmax = Math.max(8, barBot + 8 - headTop);
  H.T = Tmax + h <= vh - 8 ? Tmax + (vh - 8 - Tmax - h) / 2 : Math.min(Tmax, vh - 8 - galBot);
  // the heading fades as it slides under the top bar; on a short phone it cannot stay clear of the bar while pinned,
  // so it goes all the way under, rather than sitting half-faded behind the clock
  const h2 = pan.querySelector('h2'); H.head = [pan.querySelector('.where'), h2].filter(Boolean);
  H.h2Top = pan.offsetTop + h2.offsetTop; H.barBot = barBot - 4;
  if (H.T + H.h2Top < H.barBot) H.T = Math.min(H.T, H.barBot - 14 - H.h2Top);
  H.T = Math.max(H.T, barBot + 4 - galTop);   // the frames never go under the bar
  H.lead = vh * .12; H.travel = H.lead + H.D + vh * .25;
  galSec.style.minHeight = (parseFloat(cs.paddingTop) + h + H.travel + parseFloat(cs.paddingBottom)) + 'px';
  wall.style.top = H.T + 'px';
  H.top = galSec.getBoundingClientRect().top + scrollY + parseFloat(cs.paddingTop);   // the panel's unstuck page position
};
if (root.classList.contains('sc')) {
  const main = document.querySelector('main');
  const P = [...document.querySelectorAll('main .pw')].map(el => ({ el, board: el.classList.contains('t-board'), wall: el === wall, e: -1, x: -1,
    pieces: [...el.querySelectorAll('[data-k]')].map(p => { const [a, b] = p.dataset.k.split(' ').map(Number);
      const card = p.closest('.card'), w = !card ? null : p.classList.contains('shot') ? [0, .55] : p.classList.contains('t') ? [.3, .8] : [.7, 1];
      return { p, a, b, c: -1, card, w }; }) }));
  const WO = P.find(o => o.wall);
  const measure = () => { hsMeasure(); const mt = main.getBoundingClientRect().top + scrollY;
    P.forEach(o => { o.top = o.wall && H.on ? H.top : mt + o.el.offsetTop; o.h = o.el.offsetHeight; }); };
  const viewTop = o => { const t = o.top - scrollY; if (!o.wall || !H.on) return t; return t > H.T ? t : t > H.T - H.travel ? H.T : t + H.travel; };
  const goal = o => {
    const vh = innerHeight, top = viewTop(o), bot = top + o.h;
    // the town board is already on screen: its first fifth of a screen of scrolling pushes the pin in
    const e = o.board ? clamp(scrollY / (vh * .22)) : clamp((vh - top) / (vh * .55));
    return [e, clamp((vh * .55 - bot) / (vh * .5))];
  };
  const cardSeen = card => clamp((gal.clientWidth - (card.offsetLeft - gal.offsetLeft - gal.scrollLeft)) / (card.offsetWidth * .9));
  const setPieces = o => {
    const seen = new Map();
    for (const q of o.pieces) {
      let c = clamp((o.e - q.a) / (q.b - q.a));
      if (H.on && q.card) { if (!seen.has(q.card)) seen.set(q.card, cardSeen(q.card)); c = Math.min(c, clamp((seen.get(q.card) - q.w[0]) / (q.w[1] - q.w[0]))); }
      if (c === q.c) continue;
      q.c = c; q.p.style.setProperty('--c', c.toFixed(4)); q.p.classList.toggle('on', c >= 1); q.p.classList.toggle('idle', c <= 0);
    }
  };
  let raf = 0;
  const tick = () => {
    raf = 0;
    if (document.body.classList.contains('explore')) return;
    let moving = false;
    if (H.on) {
      const gp = clamp((H.T - (H.top - scrollY) - H.lead) / H.D);
      let p = H.p < 0 ? gp : H.p + (gp - H.p) * .2;
      if (Math.abs(gp - p) < .001) p = gp; else moving = true;
      if (p !== H.p) { H.p = p; gal.scrollLeft = p * H.D; }
    }
    for (const o of P) {
      const [ge, gx] = goal(o);
      let e = o.e < 0 ? ge : o.e + (ge - o.e) * .2, x = o.x < 0 ? gx : o.x + (gx - o.x) * .2;
      if (Math.abs(ge - e) < .002) e = ge; else moving = true;
      if (Math.abs(gx - x) < .002) x = gx; else moving = true;
      if (e !== o.e) { o.e = e; o.el.style.setProperty('--e', e.toFixed(4)); setPieces(o); }
      else if (o.wall && H.on) setPieces(o);
      if (x !== o.x) { o.x = x; o.el.style.setProperty('--x', x.toFixed(4)); }
    }
    if (H.on && WO) { const a = clamp((viewTop(WO) + H.h2Top - H.barBot + 14) / 14);
      if (a !== H.a) { H.a = a; H.head.forEach(e => { e.style.opacity = a < 1 ? a.toFixed(3) : ''; }); } }
    if (moving) raf = requestAnimationFrame(tick);
  };
  const kick = () => { if (!raf) raf = requestAnimationFrame(tick); };
  let lastW = 0;
  const remeasure = () => { measure(); H.p = -1; kick(); };
  addEventListener('scroll', kick, { passive: true });
  if (gal) gal.addEventListener('focusin', e => { const card = H.on && e.target.closest('.card'); if (!card) return;
    requestAnimationFrame(() => { const want = clamp((card.offsetLeft - gal.offsetLeft - (gal.clientWidth - card.offsetWidth) / 2) / H.D) * H.D;
      scrollTo({ top: H.top - H.T + H.lead + want }); }); });
  addEventListener('resize', () => { if (innerWidth !== lastW || !H.on) { lastW = innerWidth; remeasure(); } else { measure(); kick(); } });
  addEventListener('load', remeasure);
  if (document.fonts) document.fonts.ready.then(remeasure);
  new MutationObserver(kick).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  lastW = innerWidth; measure(); tick();
}
/* gallery buttons: step one frame at a time. While the scroll drives the row, they scroll the page to that frame */
if (gal && galNav) {
  const [galPrev, galNext] = galNav.querySelectorAll('button');
  const galUpd = () => { const max = gal.scrollWidth - gal.clientWidth; galNav.hidden = max < 4; galPrev.disabled = gal.scrollLeft < 4; galNext.disabled = gal.scrollLeft > max - 4; };
  const galGo = d => {
    const c = gal.querySelector('.card'), step = c ? c.offsetWidth + parseFloat(getComputedStyle(gal).columnGap || 0) : gal.clientWidth;
    if (H.on) { const to = Math.max(0, Math.min(H.D, gal.scrollLeft + d * step)); scrollTo({ top: H.top - H.T + H.lead + to, behavior: 'smooth' }); return; }
    gal.scrollBy({ left: d * step, behavior: root.classList.contains('sc') ? 'smooth' : 'auto' });
  };
  galPrev.addEventListener('click', () => galGo(-1));
  galNext.addEventListener('click', () => galGo(1));
  gal.addEventListener('scroll', galUpd, { passive: true });
  addEventListener('resize', galUpd);
  galUpd();
}
}
