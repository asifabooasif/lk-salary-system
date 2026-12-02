/* Offline shell: pages and libraries are cached; Firestore keeps its own offline copy of the data. Network first, cache as fallback. */
const V = 'lk-salary-v5';
const LOCAL = ['./', 'index.html', 'manifest.json', 'css/theme.css', 'css/mobile.css', 'css/fx.css', 'css/pro.css', 'icons/icon.svg', 'js/core/config.js', 'js/core/utils.js', 'js/core/calc.js', 'js/core/store.js', 'js/core/security.js', 'js/core/auth.js', 'js/core/router.js',
  ...['dashboard', 'workers', 'attendance', 'ledger', 'payrun', 'slipdoc', 'payslip', 'slips', 'loans', 'ai', 'close', 'chat', 'reports', 'components', 'design', 'settings', 'messaging', 'users', 'timeline', 'datatools', 'guide'].map(n => 'js/modules/' + n + '.js'), 'js/modules/fx.js', 'js/modules/install.js', 'js/modules/profile.js', 'js/modules/aifab.js', 'js/modules/phone.js', 'js/mobile.js', 'js/app.js'];
const CDN = ['gstatic.com', 'cdnjs.cloudflare.com', 'cdn.jsdelivr.net', 'cdn.emailjs.com'];
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(LOCAL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== V).map(x => caches.delete(x)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET') return;
  if (u.origin !== location.origin && !CDN.some(h => u.hostname.endsWith(h))) return;
  if (/firestore\.googleapis\.com|identitytoolkit|securetoken/.test(u.hostname)) return;
  e.respondWith(fetch(e.request).then(r => { if (r && (r.ok || r.type === 'opaque')) { const cp = r.clone(); caches.open(V).then(c => c.put(e.request, cp)); } return r; }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(m => m || (e.request.mode === 'navigate' ? caches.match('index.html') : Response.error()))));
});
