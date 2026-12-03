/* Motion helpers: animated numbers on every KPI card, button ripple, living background on the sign-in screen.
   Nothing here touches data. It is skipped for people who prefer reduced motion. */
(E => {
  let calm = false; try { calm = !!(JSON.parse(localStorage.getItem('sal_prefs') || '{}') || {}).calm; } catch (e) { }
  const lite = (navigator.deviceMemory && navigator.deviceMemory <= 2) || (navigator.connection && navigator.connection.saveData);
  const still = (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) || calm || lite;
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

  /* ---- cursor spotlight + 3D tilt on KPI cards ---- */
  document.addEventListener('pointermove', e => {
    const c = e.target.closest && e.target.closest('.kp .k, .ai-card'); if (!c) return;
    const r = c.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; c.style.setProperty('--mx', x + 'px'); c.style.setProperty('--my', y + 'px');
    if (c.classList.contains('k') && e.pointerType === 'mouse') c.style.transform = `perspective(700px) rotateX(${((y / r.height) - .5) * -9}deg) rotateY(${((x / r.width) - .5) * 9}deg) translateY(-4px)`;
  }, { passive: true });
  document.addEventListener('pointerout', e => { const c = e.target.closest && e.target.closest('.kp .k'); if (c && !c.contains(e.relatedTarget)) c.style.transform = ''; }, { passive: true });
  /* ---- thin progress bar on every page change ---- */
  try { const bar = document.createElement('div'); bar.id = 'fx-bar'; document.body.appendChild(bar); addEventListener('hashchange', () => { bar.classList.remove('go'); void bar.offsetWidth; bar.classList.add('go'); }); } catch (e) { }
  /* ---- confetti burst on every success message ---- */
  let cv2 = null, parts = [], raf = 0;
  const burst = () => {
    if (!cv2) { cv2 = document.createElement('canvas'); cv2.id = 'fx-conf'; document.body.appendChild(cv2); }
    cv2.width = innerWidth; cv2.height = innerHeight; const x0 = innerWidth - 150, y0 = innerHeight - 70, col = ['#22d3ee', '#6366f1', '#a855f7', '#34d399', '#fbbf24', '#f87171'];
    for (let i = 0; i < 34; i++) { const a = -Math.PI / 2 + (Math.random() - .5) * 1.6, v = 5 + Math.random() * 7; parts.push({ x: x0, y: y0, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: 3 + Math.random() * 4, c: col[i % col.length], life: 1, rot: Math.random() * 6 }); }
    if (!raf) raf = requestAnimationFrame(tick);
  };
  const tick = () => {
    const c = cv2.getContext('2d'); c.clearRect(0, 0, cv2.width, cv2.height);
    parts = parts.filter(p => p.life > 0); parts.forEach(p => { p.x += p.vx; p.y += p.vy; p.vy += .32; p.vx *= .985; p.life -= .014; p.rot += .2; c.globalAlpha = Math.max(0, p.life); c.fillStyle = p.c; c.save(); c.translate(p.x, p.y); c.rotate(p.rot); c.fillRect(-p.r, -p.r / 2, p.r * 2, p.r); c.restore(); });
    if (parts.length) raf = requestAnimationFrame(tick); else { raf = 0; c.clearRect(0, 0, cv2.width, cv2.height); }
  };
  const t0 = E.toast; if (t0) E.toast = (m, t) => { t0(m, t); if (t === 'success') { try { burst(); } catch (e) { } } };

  /* ---- sign-in screen: floating network of dots ---- */
  const g = E.$('gate'); if (!g || !g.getContext && !document.createElement('canvas').getContext) return;
  const cv = document.createElement('canvas'); cv.id = 'fx-net'; g.insertBefore(cv, g.firstChild);
  const x = cv.getContext('2d'); if (!x) return; let W = 0, H = 0, P = [];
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
