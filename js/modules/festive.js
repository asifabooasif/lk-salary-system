/* Festive mode: snow, string lights, Santa hats on the logo, Christmas / New Year greetings and a season's-greetings card.
   On automatically from 1 December to 6 January; each person can switch it off in My Profile. Calm mode / reduced motion keep it still. */
(E => {
  /* ---------- the season (pure, testable) ---------- */
  const season = (d) => {
    d = d || new Date(); const m = d.getMonth(), day = d.getDate();
    if (!(m === 11 || (m === 0 && day <= 6))) return { on: false };
    const xmas = new Date(d.getFullYear(), 11, 25), days = Math.ceil((new Date(d.getFullYear(), 11, 25, 0, 0, 0) - new Date(d.getFullYear(), m, day, 0, 0, 0)) / 864e5);
    let kind = 'run';   /* run-up to Christmas */
    if (m === 11 && day === 25) kind = 'xmas'; else if (m === 11 && day === 24) kind = 'eve'; else if (m === 11 && day >= 26 && day <= 30) kind = 'hol'; else if ((m === 11 && day === 31) || m === 0) kind = 'ny';
    return { on: true, kind: kind, days: kind === 'run' ? days : 0, xmas: xmas };
  };
  E.festSeason = season;
  const enabled = d => season(d).on && !(E.prefs && E.prefs.nofest);
  E.festOn = enabled;
  const G = { xmas: { en: 'Merry Christmas', si: 'සුබ නත්තලක්', ta: 'கிறிஸ்துமஸ் நல்வாழ்த்துக்கள்', e: '🎄' }, eve: { en: 'Merry Christmas Eve', si: 'සුබ නත්තල් සැන්දෑවක්', ta: 'கிறிஸ்துமஸ் ஈவ் வாழ்த்துக்கள்', e: '🎅' }, hol: { en: 'Happy Holidays', si: 'සුබ උත්සව සමයක්', ta: 'இனிய விடுமுறை நாட்கள்', e: '🎁' }, ny: { en: 'Happy New Year', si: 'සුබ අලුත් අවුරුද්දක්', ta: 'புத்தாண்டு வாழ்த்துக்கள்', e: '🎆' } };

  /* greetings: Christmas Eve to New Year get their own words; the rest of December keeps "Good morning" with a tree */
  const h0 = E.hello; E.hello = (name, lang, d) => {
    const r = h0(name, lang); if (!enabled(d)) return r; const s = season(d), l = lang || (E.prefs && E.prefs.lang) || 'en', g = G[s.kind];
    if (g) return { text: g[l] || g.en, emoji: g.e, part: r.part }; return Object.assign({}, r, { emoji: '🎄' });
  };
  /* small line for the Dashboard greeting */
  E.festLine = d => { if (!enabled(d)) return ''; const s = season(d); if (s.kind === 'run' || s.kind === 'hol') return ''; /* no countdown or filler text on ordinary days: only Christmas Eve, Day and New Year */ if (s.kind === 'eve') return ' · 🎅 Christmas Eve'; if (s.kind === 'xmas') return ' · 🎄 Merry Christmas!'; return ' · 🎆 Happy New Year'; };

  /* ---------- decoration ---------- */
  const root = document.documentElement, still = () => { try { return (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) || root.classList.contains('calm') || root.classList.contains('lite'); } catch (e) { return false; } };
  let lights = null, cv = null, raf = 0, flakes = [], W = 0, H = 0, last = 0;
  const COL = ['#ef4444', '#fbbf24', '#22c55e', '#38bdf8', '#f472b6'];
  const buildLights = () => {
    if (lights) lights.remove(); lights = document.createElement('div'); lights.id = 'xl'; lights.setAttribute('aria-hidden', 'true');
    const n = Math.max(10, Math.round(innerWidth / 34)); let h = ''; for (let i = 0; i < n; i++) { const y = Math.round(Math.sin(i / (n - 1) * Math.PI) * 10); h += `<i style="--c:${COL[i % COL.length]};--d:${(i % 7) * .23}s;margin-top:${Math.max(0, 10 - y)}px"></i>`; }
    lights.innerHTML = h; document.body.appendChild(lights);
  };
  const size = () => { if (!cv) return; W = cv.width = innerWidth; H = cv.height = innerHeight; const n = Math.max(26, Math.min(90, Math.round(W * H / 20000))); while (flakes.length < n) flakes.push(flake(true)); flakes.length = Math.min(flakes.length, n + 80); };
  const flake = fresh => ({ x: Math.random() * (W || innerWidth), y: fresh ? Math.random() * (H || innerHeight) : -10, r: 1 + Math.random() * 2.6, vy: .35 + Math.random() * .9, vx: (Math.random() - .5) * .3, ph: Math.random() * 6.3, burst: 0 });
  const tick = t => {
    raf = 0; if (!cv || document.hidden) return; const dt = Math.min(2, (t - last) / 16.7 || 1); last = t; const c = cv.getContext('2d'); if (!c) return; c.clearRect(0, 0, W, H); c.fillStyle = 'rgba(255,255,255,.85)';
    for (let i = flakes.length - 1; i >= 0; i--) { const f = flakes[i]; f.ph += .012 * dt; f.x += (f.vx + Math.sin(f.ph) * .35) * dt; f.y += f.vy * dt; if (f.burst) { f.burst -= dt; if (f.burst <= 0) { flakes.splice(i, 1); continue; } } if (f.y > H + 6) { if (f.burst) { flakes.splice(i, 1); continue; } f.y = -6; f.x = Math.random() * W; } if (f.x > W + 6) f.x = -6; if (f.x < -6) f.x = W + 6; c.beginPath(); c.arc(f.x, f.y, f.r, 0, 6.3); c.fill(); }
    raf = requestAnimationFrame(tick);
  };
  const start = () => { if (still() || cv || !document.body || !window.requestAnimationFrame) return; cv = document.createElement('canvas'); cv.id = 'xs'; cv.setAttribute('aria-hidden', 'true'); document.body.appendChild(cv); flakes = []; size(); raf = requestAnimationFrame(tick); };
  const stop = () => { if (raf) cancelAnimationFrame(raf); raf = 0; if (cv) { cv.remove(); cv = null; } flakes = []; };
  E.snowBurst = () => { if (!cv) start(); if (!cv) return; for (let i = 0; i < 70; i++) { const f = flake(false); f.y = Math.random() * H * .5; f.vy += 1.5; f.burst = 220; flakes.push(f); } };
  function refresh() {
    try {   /* decoration must never be able to break the app */
      const on = enabled(); root.classList.toggle('xmas', on);
      if (!on) { stop(); if (lights) { lights.remove(); lights = null; } return; }
      if (!lights) buildLights(); start();
    } catch (e) { console.warn('festive', e); }
  }
  E.festRefresh = refresh;
  addEventListener('resize', () => { if (!root.classList.contains('xmas')) return; if (lights) buildLights(); size(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && cv && !raf) { last = performance.now(); raf = requestAnimationFrame(tick); } });
  /* tap the logo five times: a snow flurry */
  let taps = [], toastAt = 0;
  document.addEventListener('click', e => { if (!root.classList.contains('xmas') || !e.target.closest || !e.target.closest('.glogo, .brand > span:first-child')) return; const t = Date.now(); taps = taps.filter(x => t - x < 3000); taps.push(t); if (taps.length >= 5) { taps = []; E.snowBurst(); if (t - toastAt > 4000) { toastAt = t; E.toast && E.toast('🎅 Ho ho ho! Merry Christmas from Lanka Shoe', 'success'); } } });

  /* ---------- season's greetings card on the Dashboard ---------- */
  const yr = () => String(new Date().getFullYear());
  const msg = 'Wishing you and your family a joyful Christmas and a prosperous New Year. Thank you for all your hard work this year.';
  E.festCard = dt => {
    if (!enabled(dt) || (E.prefs && E.prefs.fdis === yr())) return ''; const d = dt || new Date(), m = d.getMonth(), day = d.getDate(); if (!(m === 0 || day >= 18)) return '';
    return `<div class="fcard"><div class="fc-art" aria-hidden="true"><span>🎄</span><span>🎁</span><span>⛄</span></div><div class="fc-t"><b>Season's greetings from Lanka Shoe</b><p>${E.esc(msg)}</p></div><div class="fc-q">${E.can('editor') && E.fs ? '<button class="btn sm" data-a="festSend">📣 Send to everyone</button>' : ''}<button class="btn sm" data-a="festHide" aria-label="Hide">✕</button></div></div>`;
  };
  E.A.festHide = () => { E.setPref('fdis', yr()); E.go(true); };
  E.A.festSend = () => E.once('fsd', async () => {
    E.need('editor');
    await E.fs.collection('pushOutbox').add({ type: 'announce', audience: 'all', title: '🎄 Season\'s greetings from Lanka Shoe', body: msg, route: 'dashboard', by: ((E.me && E.me.email) || '').toLowerCase(), createdAt: Date.now() }); E.toast('Greeting sent to everyone with notifications on 🎄', 'success');
  });
  const wrap = () => { const d = E.R.dashboard; if (!d || d.festWrapped) return; d.festWrapped = true; const f = d.fn; d.fn = p => { let c = ''; try { c = E.festCard(); } catch (e) { } return c + f(p); }; };
  wrap(); if (window.addEventListener) window.addEventListener('load', wrap); E.festWrap = wrap;
  /* start now, and again after sign-in (preferences are loaded by then) */
  E.boots.push(refresh); setTimeout(refresh, 0);
})(window.ERP);
