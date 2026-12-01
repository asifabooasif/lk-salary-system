/* "Download as app": shows an install button as soon as the site opens (sign-in screen and inside the app) when the browser can install it.
   Android / desktop Chrome / Edge: one tap installs. iPhone / iPad (Safari): shows the Share → Add to Home Screen steps.
   Hidden once installed or when the app is already running as an installed app. */
(E => {
  const standalone = () => (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
  if (standalone()) return;
  const ua = navigator.userAgent || '', ios = /iphone|ipad|ipod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const safariIos = ios && /safari/i.test(ua) && !/crios|fxios|edgios/i.test(ua);
  let ev = null, pill = null;
  const hidden = () => { const t = +localStorage.getItem('sal_pwa_x') || 0; return Date.now() - t < 3 * 864e5; };
  const hdr = () => { const tr = document.querySelector('.top .tr'); if (!tr || E.$('pwaHdr')) return; const b = document.createElement('button'); b.id = 'pwaHdr'; b.className = 'btn pwa-hdr on'; b.dataset.a = 'pwaInstall'; b.innerHTML = '📲 Install app'; tr.insertBefore(b, tr.firstChild); };
  const show = () => {
    hdr();
    if (pill || hidden() || !(ev || ios)) return;
    pill = document.createElement('div'); pill.className = 'pwa-pill';
    pill.innerHTML = '<span class="ic">📲</span><span>Get Lanka Shoe Salary as an app</span><button data-a="pwaInstall">Install</button><button class="x" data-a="pwaHide" aria-label="Not now">✕</button>';
    document.body.appendChild(pill);
  };
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); ev = e; setTimeout(show, 600); });
  window.addEventListener('appinstalled', () => { ev = null; if (pill) pill.remove(); const h = E.$('pwaHdr'); if (h) h.remove(); pill = null; E.toast && E.toast('App installed 🎉', 'success'); });
  E.A.pwaHide = () => { localStorage.setItem('sal_pwa_x', String(Date.now())); if (pill) { pill.remove(); pill = null; } };
  E.A.pwaInstall = async () => {
    if (ev) { ev.prompt(); try { await ev.userChoice; } catch (e) { } ev = null; if (pill) { pill.remove(); pill = null; } return; }
    const steps = ios
      ? (safariIos ? '<ol><li>Tap the <b>Share</b> button <kbd>⬆︎</kbd> at the bottom of Safari.</li><li>Scroll and tap <b>Add to Home Screen</b>.</li><li>Tap <b>Add</b>. The app icon appears on your home screen.</li></ol>' : '<p>On iPhone / iPad, open this page in <b>Safari</b>, then use Share → Add to Home Screen.</p>')
      : '<ol><li>Open the browser menu <kbd>⋮</kbd> (Chrome / Edge).</li><li>Tap <b>Install app</b> or <b>Add to Home screen</b>.</li></ol><p class="muted">If you do not see it, this browser may not support installing. Chrome and Edge do.</p>';
    E.modal('📲 Install as an app', `<div class="pwa-sheet"><p>Runs full screen like a normal app, opens faster, and keeps working on a weak connection.</p>${steps}</div>`, '<button class="btn p" data-a="close">Got it</button>');
  };
  /* iPhone Safari never fires the event, so offer the steps directly; others wait for beforeinstallprompt */
  if (ios) setTimeout(show, 1500);
  /* the header button needs the app screen to exist */
  setInterval(() => { if (ev || ios) hdr(); }, 2500);
})(window.ERP);
