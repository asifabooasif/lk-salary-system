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

  /* pull down at the top of a screen to refresh (phones / installed app) */
  (function () {
    if (!window.matchMedia || !matchMedia('(pointer:coarse)').matches) return;
    let y0 = 0, pull = 0, on = false, el = null; const mk = () => { if (!el) { el = document.createElement('div'); el.id = 'ptr'; el.textContent = '⟳'; document.body.appendChild(el); } return el; };
    const top = () => (document.scrollingElement || document.documentElement).scrollTop <= 0 && !document.querySelector('#mw.o, #aipanel.open, #pal');
    document.addEventListener('touchstart', e => { const app = E.$('app'); on = !!(app && app.style.display !== 'none') && top() && e.touches.length === 1; y0 = e.touches[0].clientY; pull = 0; }, { passive: true });
    document.addEventListener('touchmove', e => { if (!on) return; pull = Math.max(0, e.touches[0].clientY - y0); if (pull > 8) { const p = mk(), k = Math.min(pull, 120); p.classList.add('on'); p.style.transform = `translate(-50%, ${k * .6 - 50}px) scale(${.6 + Math.min(k / 120, 1) * .5}) rotate(${k * 3}deg)`; } }, { passive: true });
    document.addEventListener('touchend', () => { if (!on || !el) { on = false; return; } on = false; if (pull > 90) { el.classList.add('spin'); try { navigator.vibrate && navigator.vibrate(10); } catch (e) { } E.go(true); setTimeout(() => { el.classList.remove('spin', 'on'); el.style.transform = ''; E.toast('Up to date ✓'); }, 700); } else { el.classList.remove('on'); el.style.transform = ''; } }, { passive: true });
  })();
})(window.ERP);
