/* Motion helpers: animated numbers on every KPI card, button ripple, living background on the sign-in screen.
   Nothing here touches data. It is skipped for people who prefer reduced motion. */
(E => {
  const still = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (still) return;
  /* ---- count-up: "Rs 1,234.50" counts from 0 to 1,234.50 once, keeping the text around the number ---- */
  const countUp = el => {
    if (el.dataset.cu) return; el.dataset.cu = '1';
    const txt = el.textContent, m = txt.match(/-?\d[\d,]*(\.\d+)?/); if (!m || el.children.length) return;
    const target = parseFloat(m[0].replace(/,/g, '')), dec = (m[1] || '').length - (m[1] ? 1 : 0); if (!isFinite(target) || target === 0) return;
    const pre = txt.slice(0, m.index), post = txt.slice(m.index + m[0].length), t0 = performance.now(), D = 900;
    const f = n => n.toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec });
    const step = t => { const p = Math.min(1, (t - t0) / D), e = 1 - Math.pow(1 - p, 3); el.textContent = pre + f(target * e) + post; if (p < 1) requestAnimationFrame(step); else el.textContent = txt; };
    requestAnimationFrame(step);
  };
  const run = () => document.querySelectorAll('#v .k > div').forEach(countUp);
  const v = E.$('v'); if (v && window.MutationObserver) new MutationObserver(run).observe(v, { childList: true });
  /* ---- ripple ---- */
  document.addEventListener('pointerdown', e => {
    const b = e.target.closest && e.target.closest('.btn'); if (!b) return;
    const r = b.getBoundingClientRect(), s = document.createElement('span'); s.className = 'fx-rip'; s.style.left = (e.clientX - r.left) + 'px'; s.style.top = (e.clientY - r.top) + 'px'; b.appendChild(s); setTimeout(() => s.remove(), 650);
  }, { passive: true });
  /* ---- sign-in screen: floating network of dots ---- */
  const g = E.$('gate'); if (!g || !g.getContext && !document.createElement('canvas').getContext) return;
  const cv = document.createElement('canvas'); cv.id = 'fx-net'; g.insertBefore(cv, g.firstChild);
  const x = cv.getContext('2d'); let W = 0, H = 0, P = [];
  const size = () => { W = cv.width = g.clientWidth; H = cv.height = g.clientHeight; P = Array.from({ length: Math.min(70, Math.round(W * H / 22000)) }, () => ({ x: Math.random() * W, y: Math.random() * H, vx: (Math.random() - .5) * .35, vy: (Math.random() - .5) * .35 })); };
  const draw = () => {
    if (g.style.display === 'none') return setTimeout(draw, 1500);
    if (!g.contains(cv)) g.insertBefore(cv, g.firstChild);
    x.clearRect(0, 0, W, H);
    P.forEach((p, i) => { p.x += p.vx; p.y += p.vy; if (p.x < 0 || p.x > W) p.vx *= -1; if (p.y < 0 || p.y > H) p.vy *= -1; x.fillStyle = 'rgba(160,190,255,.8)'; x.beginPath(); x.arc(p.x, p.y, 1.8, 0, 6.3); x.fill();
      for (let j = i + 1; j < P.length; j++) { const q = P[j], d = Math.hypot(p.x - q.x, p.y - q.y); if (d < 130) { x.strokeStyle = 'rgba(140,170,255,' + (.22 * (1 - d / 130)) + ')'; x.beginPath(); x.moveTo(p.x, p.y); x.lineTo(q.x, q.y); x.stroke(); } } });
    requestAnimationFrame(draw);
  };
  size(); addEventListener('resize', size); draw();
})(window.ERP);
