/* Offline shell: pages and libraries are cached; Firestore keeps its own offline copy of the data. Network first, cache as fallback. */
const V = 'lk-salary-v11';
const LOCAL = ['./', 'index.html', 'check.html', 'manifest.json', 'css/theme.css', 'css/mobile.css', 'css/fx.css', 'css/pro.css', 'css/festive.css', 'icons/icon.svg', 'js/core/config.js', 'js/core/utils.js', 'js/core/calc.js', 'js/core/store.js', 'js/core/security.js', 'js/core/auth.js', 'js/core/router.js',
  ...['dashboard', 'workers', 'attendance', 'ledger', 'payrun', 'slipdoc', 'payslip', 'slips', 'loans', 'ai', 'close', 'chat', 'reports', 'components', 'design', 'settings', 'messaging', 'users', 'timeline', 'datatools', 'guide'].map(n => 'js/modules/' + n + '.js'), 'js/modules/fx.js', 'js/modules/install.js', 'js/modules/profile.js', 'js/modules/onboard.js', 'js/modules/polish.js', 'js/modules/guard.js', 'js/modules/push.js', 'js/modules/festive.js', 'js/modules/aifab.js', 'js/modules/phone.js', 'js/mobile.js', 'js/app.js'];
const CDN = ['gstatic.com', 'cdnjs.cloudflare.com', 'cdn.jsdelivr.net', 'cdn.emailjs.com'];
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(LOCAL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== V).map(x => caches.delete(x)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET') return;
  if (u.origin !== location.origin && !CDN.some(h => u.hostname.endsWith(h))) return;
  if (/firestore\.googleapis\.com|identitytoolkit|securetoken/.test(u.hostname)) return;
  e.respondWith((u.origin === location.origin ? fetch(e.request.mode === 'navigate' ? e.request.url : e.request, { cache: 'no-cache' }) : fetch(e.request)).then(r => { if (r && (r.ok || r.type === 'opaque')) { const cp = r.clone(); caches.open(V).then(c => c.put(e.request, cp)); } return r; }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(m => m || (e.request.mode === 'navigate' ? caches.match('index.html') : Response.error()))));
});

/* ---------- push notifications (work even when the app is closed) ----------
   The server (Cloud Functions, see firebase/functions) sends DATA messages; this worker turns them into a normal phone notification. */
try {
  importScripts('https://www.gstatic.com/firebasejs/10.7.1/firebase-app-compat.js', 'https://www.gstatic.com/firebasejs/10.7.1/firebase-messaging-compat.js');
  firebase.initializeApp({ apiKey: 'AIzaSyCWjiSNJWgCp5xSC4jWfFrjnxgJ6sILC7w', authDomain: 'lk-salary.firebaseapp.com', projectId: 'lk-salary', storageBucket: 'lk-salary.firebasestorage.app', messagingSenderId: '855308990839', appId: '1:855308990839:web:8816b4a7fd95377e21c972' });
  firebase.messaging().onBackgroundMessage(p => {
    const d = (p && p.data) || {}, title = d.title || 'Lanka Shoe Salary';
    return self.registration.showNotification(title, { body: d.body || '', icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', tag: d.tag || d.type || 'lk', renotify: true, vibrate: [120, 60, 120], data: { url: d.route ? './index.html#/' + d.route : './index.html' } });
  });
} catch (e) { /* offline at install time: push simply starts after the next update */ }
self.addEventListener('notificationclick', e => {
  e.notification.close(); const url = new URL((e.notification.data && e.notification.data.url) || './index.html', self.registration.scope).href;
  e.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => { for (const c of list) { if ('focus' in c) return c.focus().then(w => { try { return w.navigate(url); } catch (x) { } }); } return clients.openWindow(url); }));
});
