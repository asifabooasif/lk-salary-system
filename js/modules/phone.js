/* Phone optimisations: a light buzz on taps, the right keyboard for number boxes, swipe-down to close pop-ups,
   animations paused when the tab is hidden, and a lighter mode for low-memory phones or "data saver". */
(E => {
  const root = document.documentElement, ua = navigator.userAgent || '';
  if (/android/i.test(ua)) root.classList.add('android'); if (/iphone|ipad|ipod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) root.classList.add('ios');
  if ((window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone) root.classList.add('standalone');
  const lite = (navigator.deviceMemory && navigator.deviceMemory <= 2) || (navigator.connection && navigator.connection.saveData); if (lite) root.classList.add('lite');
  /* pause every animation while the app is in the background (saves battery) */
  document.addEventListener('visibilitychange', () => root.classList.toggle('paused', document.hidden));
  /* tiny vibration on taps of real controls (phones only, can be switched off in My Profile) */
  const buzz = () => { try { if (!(E.prefs && E.prefs.nohaptic) && navigator.vibrate && matchMedia('(pointer:coarse)').matches) navigator.vibrate(6); } catch (e) { } };
  document.addEventListener('click', e => { if (e.target.closest && e.target.closest('[data-a],[data-nav],#mbar button,.ai-chips button')) buzz(); }, { passive: true });
  /* number boxes: decimal keypad on phones */
  const fix = n => (n.querySelectorAll ? n : document).querySelectorAll('input[type=number]:not([inputmode])').forEach(i => i.setAttribute('inputmode', i.step && i.step !== '1' && i.step !== 'any' ? 'decimal' : (i.step === '1' ? 'numeric' : 'decimal')));
  if (window.MutationObserver) new MutationObserver(m => { if (m.some(x => x.addedNodes.length)) fix(document); }).observe(document.body, { childList: true, subtree: true });
  fix(document);
  /* pop-ups are bottom sheets on phones: swipe the top edge down to close */
  let g = null;
  document.addEventListener('touchstart', e => {
    const m = e.target.closest && e.target.closest('#mw .m'); if (!m || innerWidth > 800) return; const r = m.getBoundingClientRect(), t = e.touches[0];
    if (t.clientY - r.top < 64) g = { y: t.clientY, m, dy: 0 };
  }, { passive: true });
  document.addEventListener('touchmove', e => { if (!g) return; g.dy = Math.max(0, e.touches[0].clientY - g.y); g.m.style.transition = 'none'; g.m.style.transform = `translateY(${g.dy}px)`; }, { passive: true });
  document.addEventListener('touchend', () => { if (!g) return; const { m, dy } = g; g = null; m.style.transition = 'transform .22s'; if (dy > 110) { m.style.transform = 'translateY(100%)'; setTimeout(() => { E.closeM(); }, 180); } else m.style.transform = ''; }, { passive: true });
})(window.ERP);
