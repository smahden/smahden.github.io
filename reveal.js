/* Scroll-scrubbed reveals.
   Every [data-r] element fades and slides in as it crosses the lower part of the screen, and goes back
   if you scroll up, so the page is unveiled one piece at a time by the scroll itself.
   [data-rg] staggers its [data-r] children so items on the same row still arrive one by one.
   [data-count="20"] counts a number up with the same progress.
   <html data-rv-steps="5"> quantises the motion into steps (used by the pixel-art concept).
   With reduced motion, nothing is hidden and nothing moves. */
(() => {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches && !window.__motionForced) return;
  const els = [...document.querySelectorAll('[data-r]')];
  if (!els.length) return;
  const root = document.documentElement;
  const steps = +(root.dataset.rvSteps || 0);
  root.classList.add('rv');
  document.querySelectorAll('[data-rg]').forEach(g => g.querySelectorAll('[data-r]').forEach((el, i) => { el._d = i; }));
  els.forEach(el => {
    if (el.dataset.count) { el._fmt = [el.dataset.pre || '', el.dataset.post || '']; el.setAttribute('aria-label', el.textContent.trim()); }
  });

  let win = [];
  function measure() {
    root.classList.add('rv-measure');
    const vh = innerHeight, y = scrollY, span = vh * 0.2, max = root.scrollHeight - vh;
    win = els.map(el => {
      const top = el.getBoundingClientRect().top + y;
      const s0 = top - vh * 0.98 + (el._d || 0) * vh * 0.05;
      return [s0, s0 + span];
    });
    root.classList.remove('rv-measure');
    // things near the end of the page can never reach the reveal line: finish them, in order, by the bottom
    const late = win.map((w, i) => [w, i]).filter(([w]) => w[1] > max - 1).sort((a, b) => a[0][1] - b[0][1]);
    late.forEach(([w], j) => { const s1 = max - (late.length - 1 - j) * vh * 0.04; w[0] = s1 - span; w[1] = s1; });
    frame();
  }
  function frame() {
    const y = scrollY;
    els.forEach((el, i) => {
      const w = win[i]; if (!w) return;
      let p = Math.min(1, Math.max(0, (y - w[0]) / (w[1] - w[0])));
      if (steps) p = Math.round(p * steps) / steps;
      if (p === el._p) return;
      el._p = p;
      el.style.setProperty('--p', p.toFixed(3));
      if (el._fmt) el.textContent = el._fmt[0] + Math.round(+el.dataset.count * p) + el._fmt[1];
    });
  }
  window.__rvMeasure = measure;
  let queued = false;
  addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; frame(); }); } }, { passive: true });
  addEventListener('resize', measure);
  addEventListener('load', measure);
  if (document.fonts) document.fonts.ready.then(measure);
  new ResizeObserver(() => measure()).observe(document.body);
  measure();
})();
