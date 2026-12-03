/* Start-up: theme, service worker, then sign-in (which loads everything else). */
(E => {
  const t = localStorage.getItem('sal_t'); if (t) document.documentElement.dataset.theme = t;
  if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(() => { });
  E.boot();
})(window.ERP);
