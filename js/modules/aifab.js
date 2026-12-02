/* Floating AI assistant + command palette.
   - A round AI button you can drag anywhere (it snaps to the nearest edge and remembers where you put it).
   - Tap it: a chat window opens on any screen. On a computer you can drag it by its title, resize it from its corners or the S / M / L / full buttons.
     On a phone it is a bottom sheet: drag the grip up or down to change its height, it snaps to small / medium / tall, swipe it down to close.
   - Ctrl/Cmd + K (or the 🔎 button) opens a quick finder for any screen, worker or action.
   Answers come from E.aiAnswer (admins / editors) or E.aiAnswerMine (workers): the same private, in-browser engine as the AI Agent screen. */
(E => {
  const KEY = 'sal_fab', phone = () => innerWidth <= 760, clamp = (n, a, b) => Math.max(a, Math.min(b, n));
  let S = { side: 'r', y: .72, w: 380, h: 540, px: null, py: null, sh: .62, open: false };
  try { S = Object.assign(S, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { } };
  const msgs = []; let fab, panel, mEl, cEl, inp, built = false, typing = false;

  function build() {
    if (built) return; built = true;
    fab = document.createElement('button'); fab.id = 'aifab'; fab.setAttribute('aria-label', 'AI assistant'); fab.innerHTML = '<span>🤖</span><i class="dot"></i>';
    panel = document.createElement('div'); panel.id = 'aipanel'; panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-label', 'AI assistant');
    panel.innerHTML = `<div class="fp-h"><span class="fp-grab"></span><b>🤖 AI Assistant</b><div class="fp-b"><button data-sz="0.4" title="Small">S</button><button data-sz="0.62" title="Medium">M</button><button data-sz="0.92" title="Large">L</button><button data-x="max" title="Full screen">⤢</button><button data-x="close" title="Close">✕</button></div></div>
      <div class="fp-m"></div><div class="fp-c"></div><div class="fp-i"><button data-x="mic" class="fp-mic" title="Speak">🎤</button><input placeholder="Ask anything…" autocomplete="off" enterkeyhint="send"><button data-x="send" class="fp-send">➤</button></div>
      <span class="fp-rs tl" data-rs="tl"></span><span class="fp-rs br" data-rs="br"></span>`;
    document.body.appendChild(fab); document.body.appendChild(panel);
    mEl = panel.querySelector('.fp-m'); cEl = panel.querySelector('.fp-c'); inp = panel.querySelector('input');
    wireFab(); wirePanel(); layout(); refresh(); hello();
  }
  function hello() {
    const n = E.firstName ? E.firstName() : '', h = E.hello ? E.hello() : { text: 'Hello', emoji: '👋' };
    msgs.push({ w: 'bot', h: `${E.esc(h.text)}${n ? ', ' + E.esc(n) : ''} ${h.emoji}<br>${E.can('editor') ? 'Ask me about balances, salaries, payroll cost or who still needs a slip.' : 'Ask me about your salary, your loans and advances, or your next pay.'}` });
  }
  const chips = () => {
    const r = E.cur ? E.cur() : '';
    if (!E.can('editor')) return ['What is my balance?', 'When will my loan finish?', 'My last salary', 'Next month estimate'];
    if (/loan|advance|ledger/.test(r)) return ['Who owes the most?', 'Risk', 'Forecast next month'];
    if (/pay|slip/.test(r)) return ['Who has no slip this month?', 'Highest paid last month', 'Forecast next month'];
    if (/worker/.test(r)) return ['Department cost', 'Highest paid last month', 'Who has no slip this month?'];
    return ['Who owes the most?', 'Who has no slip this month?', 'Forecast next month', 'Health score'];
  };
  function draw() {
    if (!built) return;
    mEl.innerHTML = msgs.map(m => `<div class="ai-b ${m.w}">${m.h}</div>`).join('') + (typing ? '<div class="ai-b bot"><span class="ai-dots"><span></span><span></span><span></span></span></div>' : '');
    cEl.innerHTML = chips().map(c => `<button>${E.esc(c)}</button>`).join(''); mEl.scrollTop = mEl.scrollHeight;
  }
  function ask(q) {
    q = String(q || '').trim(); if (!q || typing) return; inp.value = ''; msgs.push({ w: 'me', h: E.esc(q) }); typing = true; draw();
    setTimeout(() => { let h; try { h = (E.can('editor') ? E.aiAnswer : E.aiAnswerMine)(q); } catch (e) { h = 'Sorry, I could not work that out.'; } typing = false; msgs.push({ w: 'bot', h }); draw(); }, 450);
  }

  /* ---------- geometry ---------- */
  function placeFab() {
    const s = 58, m = 12, top = clamp(S.y * innerHeight, 70, innerHeight - s - (phone() ? 84 : m)); fab.style.top = top + 'px'; fab.style.left = (S.side === 'l' ? m : innerWidth - s - m) + 'px';
  }
  function layout() {
    if (!built) return; placeFab();
    panel.classList.toggle('open', !!S.open); panel.classList.toggle('sheet', phone()); document.body.classList.toggle('fp-open', !!S.open && phone());
    if (phone()) { panel.style.cssText = `height:${Math.round(clamp(S.sh, .3, .96) * 100)}dvh`; return; }
    const w = clamp(S.w, 300, innerWidth - 16), h = clamp(S.h, 320, innerHeight - 16);
    let x = S.px, y = S.py; if (x === null || y === null) { x = S.side === 'l' ? 12 : innerWidth - w - 12; y = innerHeight - h - 82; }
    panel.style.cssText = `width:${w}px;height:${h}px;left:${clamp(x, 8, innerWidth - w - 8)}px;top:${clamp(y, 8, innerHeight - h - 8)}px`;
  }
  const open = on => { build(); S.open = on === undefined ? !S.open : on; layout(); save(); if (S.open) { draw(); setTimeout(() => { if (!phone() && inp) inp.focus(); }, 120); } };
  E.A.aiFab = () => open(true);

  /* ---------- floating button: drag anywhere, snaps to an edge ---------- */
  function wireFab() {
    let sx, sy, ox, oy, drag = false, down = false;
    fab.addEventListener('pointerdown', e => { down = true; drag = false; sx = e.clientX; sy = e.clientY; const r = fab.getBoundingClientRect(); ox = r.left; oy = r.top; fab.setPointerCapture(e.pointerId); });
    fab.addEventListener('pointermove', e => { if (!down) return; const dx = e.clientX - sx, dy = e.clientY - sy; if (!drag && Math.hypot(dx, dy) > 6) { drag = true; fab.classList.add('drag'); } if (drag) { fab.style.left = clamp(ox + dx, 4, innerWidth - 62) + 'px'; fab.style.top = clamp(oy + dy, 60, innerHeight - 62) + 'px'; } });
    const end = () => { if (!down) return; down = false; fab.classList.remove('drag'); if (drag) { const r = fab.getBoundingClientRect(); S.side = r.left + 29 < innerWidth / 2 ? 'l' : 'r'; S.y = r.top / innerHeight; save(); placeFab(); } else { buzz(); open(); } };
    fab.addEventListener('pointerup', end); fab.addEventListener('pointercancel', () => { down = false; fab.classList.remove('drag'); });
  }
  const buzz = () => { try { if (!E.prefs.nohaptic && navigator.vibrate) navigator.vibrate(8); } catch (e) { } };

  /* ---------- panel: buttons, drag, resize, sheet gestures ---------- */
  function wirePanel() {
    panel.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.x === 'close') return open(false); if (b.dataset.x === 'send') return ask(inp.value);
      if (b.dataset.x === 'max') { if (phone()) S.sh = .96; else { S.w = innerWidth - 24; S.h = innerHeight - 24; S.px = 12; S.py = 12; } layout(); return save(); }
      if (b.dataset.x === 'mic') return voice(b);
      if (b.dataset.sz) { const f = +b.dataset.sz; if (phone()) S.sh = f; else { S.w = f < .5 ? 340 : f < .8 ? 400 : Math.min(560, innerWidth - 24); S.h = Math.round(innerHeight * (f < .5 ? .5 : f < .8 ? .66 : .9)); S.px = null; S.py = null; } layout(); return save(); }
      if (b.parentElement === cEl) ask(b.textContent);
    });
    inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); ask(inp.value); } if (e.key === 'Escape') open(false); });
    mEl.addEventListener('click', e => { if (e.target.closest('a') && phone()) setTimeout(() => open(false), 60); });
    /* move (desktop) / change height (phone) by dragging the title bar */
    const head = panel.querySelector('.fp-h'); let g = null;
    head.addEventListener('pointerdown', e => { if (e.target.closest('button')) return; const r = panel.getBoundingClientRect(); g = { x: e.clientX, y: e.clientY, l: r.left, t: r.top, h: r.height }; head.setPointerCapture(e.pointerId); });
    head.addEventListener('pointermove', e => {
      if (!g) return; if (phone()) { S.sh = clamp((innerHeight - e.clientY + 18) / innerHeight, .2, .96); panel.style.height = Math.round(S.sh * 100) + 'dvh'; }
      else { S.px = g.l + e.clientX - g.x; S.py = g.t + e.clientY - g.y; panel.style.left = clamp(S.px, 8, innerWidth - panel.offsetWidth - 8) + 'px'; panel.style.top = clamp(S.py, 8, innerHeight - panel.offsetHeight - 8) + 'px'; }
    });
    const hend = () => { if (!g) return; g = null; if (phone()) { if (S.sh < .24) { S.sh = .62; open(false); return; } const snaps = [.4, .62, .92]; S.sh = snaps.reduce((a, b) => Math.abs(b - S.sh) < Math.abs(a - S.sh) ? b : a); layout(); } save(); };
    head.addEventListener('pointerup', hend); head.addEventListener('pointercancel', hend);
    /* resize from the corners (computer) */
    panel.querySelectorAll('.fp-rs').forEach(h => {
      let r0 = null; h.addEventListener('pointerdown', e => { e.stopPropagation(); const r = panel.getBoundingClientRect(); r0 = { x: e.clientX, y: e.clientY, l: r.left, t: r.top, w: r.width, h: r.height }; h.setPointerCapture(e.pointerId); });
      h.addEventListener('pointermove', e => { if (!r0) return; const dx = e.clientX - r0.x, dy = e.clientY - r0.y;
        if (h.dataset.rs === 'br') { S.w = clamp(r0.w + dx, 300, innerWidth - r0.l - 8); S.h = clamp(r0.h + dy, 320, innerHeight - r0.t - 8); S.px = r0.l; S.py = r0.t; }
        else { const w = clamp(r0.w - dx, 300, r0.l + r0.w - 8), hh = clamp(r0.h - dy, 320, r0.t + r0.h - 8); S.w = w; S.h = hh; S.px = r0.l + r0.w - w; S.py = r0.t + r0.h - hh; }
        layout(); });
      h.addEventListener('pointerup', () => { if (r0) { r0 = null; save(); } });
    });
  }
  function voice(btn) {
    const R = window.SpeechRecognition || window.webkitSpeechRecognition; if (!R) return E.toast('Voice input is not supported in this browser', 'error');
    const r = new R(); r.lang = (E.prefs && E.prefs.lang === 'si') ? 'si-LK' : (E.prefs && E.prefs.lang === 'ta') ? 'ta-LK' : 'en-US'; btn.classList.add('rec'); r.onresult = ev => { inp.value = ev.results[0][0].transcript; ask(inp.value); }; r.onend = () => btn.classList.remove('rec'); r.onerror = () => btn.classList.remove('rec'); try { r.start(); } catch (e) { btn.classList.remove('rec'); }
  }

  /* ---------- show / hide, alert dot, keyboard on phones ---------- */
  function refresh() {
    if (!built) return; const app = E.$('app'), ok = app && app.style.display !== 'none' && !(E.prefs && E.prefs.nofab) && E.cur && E.cur() !== 'ai' && !!E.role;
    fab.style.display = ok ? 'flex' : 'none'; if (!ok && S.open) { panel.classList.remove('open'); document.body.classList.remove('fp-open'); } else if (ok) layout();
    let n = 0; try { if (ok && E.can('editor') && E.aiWatch) n = E.aiWatch().list.filter(f => f.sev === 'bad' || f.sev === 'warn').length; } catch (e) { }
    fab.classList.toggle('alert', n > 0); fab.title = n ? `AI assistant · ${n} thing(s) need attention` : 'AI assistant'; if (S.open) draw();
  }
  E.fabRefresh = refresh;
  E.boots.push(() => { build(); refresh(); setInterval(refresh, 45000); addEventListener('hashchange', () => setTimeout(refresh, 50)); });
  addEventListener('resize', () => { layout(); });
  if (window.visualViewport) visualViewport.addEventListener('resize', () => { if (!built || !phone()) return; const kb = Math.max(0, innerHeight - visualViewport.height - visualViewport.offsetTop); panel.style.bottom = kb + 'px'; });
  document.addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'j') { e.preventDefault(); if (E.role) open(); } });

  /* ================= command palette ================= */
  let pal = null, items = [], sel = 0;
  const catalog = () => {
    const a = (E.N || []).filter(n => E.can(n.min)).map(n => ({ t: n.label, i: n.ico, s: 'Go to', go: () => { location.hash = '#/' + n.id; } }));
    a.push({ t: 'Toggle dark / light', i: '🌓', s: 'Action', go: () => E.A.theme() }, { t: 'Open AI assistant', i: '🤖', s: 'Action', go: () => open(true) }, { t: 'Install as app', i: '📲', s: 'Action', go: () => E.A.pwaInstall && E.A.pwaInstall() }, { t: 'Sign out', i: '🚪', s: 'Action', go: () => E.A.logout && E.A.logout() });
    if (E.can('editor')) (E.D.workers || []).forEach(w => a.push({ t: w.name, i: '👷', s: 'Worker · ' + (w.empId || ''), go: () => { location.hash = '#/worker/' + w.id; } }));
    return a;
  };
  function palDraw() {
    const q = pal.querySelector('input').value.toLowerCase().split(/\s+/).filter(Boolean), all = catalog();
    items = all.filter(x => q.every(t => (x.t + ' ' + x.s).toLowerCase().includes(t))).slice(0, 9); sel = clamp(sel, 0, Math.max(0, items.length - 1));
    pal.querySelector('.pal-l').innerHTML = items.length ? items.map((x, i) => `<div class="pal-i ${i === sel ? 'on' : ''}" data-i="${i}"><span>${x.i}</span><b>${E.esc(x.t)}</b><small>${E.esc(x.s)}</small></div>`).join('') : '<div class="pal-e">No matches</div>';
  }
  function palClose() { if (pal) { pal.remove(); pal = null; } }
  function palOpen() {
    if (!E.role || pal) return; pal = document.createElement('div'); pal.id = 'pal'; pal.innerHTML = '<div class="pal-b"><input placeholder="Search screens, workers, actions…" autocomplete="off"><div class="pal-l"></div><div class="pal-f"><kbd>↑↓</kbd> move <kbd>Enter</kbd> open <kbd>Esc</kbd> close</div></div>'; document.body.appendChild(pal);
    const i = pal.querySelector('input'); i.focus(); sel = 0; palDraw(); i.addEventListener('input', () => { sel = 0; palDraw(); });
    const run = k => { const x = items[k]; if (x) { palClose(); setTimeout(x.go, 30); } };
    pal.addEventListener('click', e => { const r = e.target.closest('.pal-i'); if (r) run(+r.dataset.i); else if (e.target === pal) palClose(); });
    i.addEventListener('keydown', e => { if (e.key === 'ArrowDown') { sel = Math.min(sel + 1, items.length - 1); palDraw(); e.preventDefault(); } else if (e.key === 'ArrowUp') { sel = Math.max(sel - 1, 0); palDraw(); e.preventDefault(); } else if (e.key === 'Enter') run(sel); else if (e.key === 'Escape') palClose(); });
  }
  E.A.palette = palOpen;
  document.addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); pal ? palClose() : palOpen(); } });
  E.boots.push(() => { const tr = document.querySelector('.top .tr'); if (tr && !E.$('palBtn')) { const b = document.createElement('button'); b.id = 'palBtn'; b.className = 'btn'; b.dataset.a = 'palette'; b.title = 'Search (Ctrl+K)'; b.textContent = '🔎'; tr.insertBefore(b, tr.firstChild.nextSibling || null); } });
})(window.ERP);
