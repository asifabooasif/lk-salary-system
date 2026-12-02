/* Quality-of-life and resilience for the whole app:
   - a friendly message instead of a silent failure when something unexpected goes wrong (and a note in the console)
   - "App updated: Reload" bar when a new version has been downloaded
   - smooth page-to-page transitions where the browser supports them
   - charts and PDF tools load in the background; the current screen redraws once they are ready */
(E => {
  /* 1. unexpected errors: tell the person once in a while, never spam */
  let last = 0, n = 0;
  const say = (m) => { const t = Date.now(); if (t - last < 6000 || n > 5) return; last = t; n++; try { E.toast('Something went wrong' + (m ? ': ' + String(m).slice(0, 90) : '') + '. Your data is safe; try again.', 'error'); } catch (e) { } };
  addEventListener('error', e => { if (e && e.message && !/ResizeObserver|Script error/i.test(e.message)) { console.error(e.error || e.message); say(); } });
  addEventListener('unhandledrejection', e => { const r = e && e.reason; if (r && /permission|insufficient/i.test(String(r.code || r.message))) return; console.error(r); say(r && (r.message || r)); });
  /* 2. new version ready */
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    const had = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (!had || document.querySelector('.upd')) return; const b = document.createElement('div'); b.className = 'upd'; b.innerHTML = '<span>✨ App updated</span><button>Reload</button>'; b.querySelector('button').onclick = () => location.reload(); document.body.appendChild(b); });
  }
  /* 3. smooth transitions between screens (Chrome / Edge / Safari 18) */
  /* only real screen changes (a hash change) get the transition; other redraws stay instant so typing and focus are never disturbed */
  const go = E.go, still = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches; let nav = false;
  addEventListener('hashchange', () => { nav = true; setTimeout(() => { nav = false; }, 80); }, true);
  E.go = function (keep) { if (nav && !keep && !still && document.startViewTransition && E.role) { nav = false; try { document.startViewTransition(() => go.call(E, keep)); return; } catch (e) { } } return go.call(E, keep); };
  /* 4. optional libraries (charts, PDF, QR, e-mail) are loaded with `defer`: redraw once they have arrived */
  addEventListener('load', () => { if (E.role && /dashboard|reports|^$/.test((E.cur && E.cur()) || '')) E.go(true); });
})(window.ERP);
