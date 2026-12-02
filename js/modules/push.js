/* Phone / desktop push notifications (Firebase Cloud Messaging). They arrive like any app notification, even when the app is closed.
   Browser side: ask permission, get this device's token, save it in pushTokens/<id> with the person's e-mail.
   Server side (firebase/functions) reads those tokens and sends: new payslip, new / changed loan or advance, chat messages, reminders, announcements.
   iPhone / iPad: works only after "Add to Home Screen" (iOS 16.4+). */
(E => {
  const me = () => ((E.me && E.me.email) || '').toLowerCase();
  const TYPES = [['payslip', '💵 My payslip is ready'], ['loans', '🏦 Loans & advances'], ['chat', '💬 Chat messages'], ['alerts', '⏰ Reminders & announcements']];
  const hash = s => { let h1 = 0xdeadbeef, h2 = 0x41c6ce57; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); h1 = Math.imul(h1 ^ c, 2654435761); h2 = Math.imul(h2 ^ c, 1597334677); } h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909); h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909); return 't' + (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36) + s.length.toString(36); };
  const ios = () => /iphone|ipad|ipod/i.test(navigator.userAgent || '') || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const standalone = () => (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
  const supported = () => { try { return !!(navigator.serviceWorker && window.PushManager && window.Notification && window.firebase && firebase.messaging && firebase.messaging.isSupported()); } catch (e) { return false; } };
  /* off | on | blocked | unsupported | needs-install (iPhone not installed) | not-set-up (no key yet) */
  E.pushState = () => { if (!supported()) return ios() && !standalone() ? 'needs-install' : 'unsupported'; if (!E.cfg.vapidKey) return 'not-set-up'; if (Notification.permission === 'denied') return 'blocked'; return Notification.permission === 'granted' && E.prefs && E.prefs.push ? 'on' : 'off'; };
  const off = () => (E.prefs && E.prefs.pnOff) || {};
  const tokenDoc = tok => E.fs.collection('pushTokens').doc(hash(tok));

  async function register(ask) {
    if (!supported()) throw new Error('This browser cannot receive push notifications.');
    if (!E.cfg.vapidKey) throw new Error('Push is not set up yet: the administrator must add the Web Push key (docs/PUSH.md).');
    if (Notification.permission === 'default' && ask) await Notification.requestPermission();
    if (Notification.permission !== 'granted') throw new Error('Notifications are blocked for this site. Allow them in the browser / phone settings, then try again.');
    const reg = await navigator.serviceWorker.ready, m = firebase.messaging();
    const token = await m.getToken({ vapidKey: E.cfg.vapidKey, serviceWorkerRegistration: reg }); if (!token) throw new Error('Could not get a notification token.');
    const w = (E.myWorkers && E.myWorkers()[0]) || null;
    await tokenDoc(token).set({ token, email: me(), role: E.role, workerId: w ? w.id : '', platform: ios() ? 'ios' : /android/i.test(navigator.userAgent || '') ? 'android' : 'desktop', standalone: standalone(), off: off(), updatedAt: Date.now() }, { merge: true });
    try { localStorage.setItem('sal_push_token', token); } catch (e) { }
    if (!listening) { listening = true; m.onMessage(p => { const d = (p && p.data) || {}; E.toast((d.title ? d.title + ' · ' : '') + (d.body || 'New notification')); try { navigator.vibrate && !E.prefs.nohaptic && navigator.vibrate([60, 40, 60]); } catch (e) { } }); }
    return token;
  }
  let listening = false;
  E.A.pnEnable = async () => { try { await register(true); E.setPref('push', 1); E.toast('Notifications are on for this device 🔔', 'success'); } catch (e) { E.toast(e.message || String(e), 'error'); } E.go(true); };
  E.A.pnDisable = async () => {
    try { const t = localStorage.getItem('sal_push_token'); if (t) { await tokenDoc(t).delete().catch(() => { }); try { await firebase.messaging().deleteToken(); } catch (e) { } localStorage.removeItem('sal_push_token'); } } catch (e) { }
    E.setPref('push', ''); E.toast('Notifications are off for this device', 'success'); E.go(true);
  };
  E.A.pnTog = async k => {
    const o = Object.assign({}, off()); if (o[k]) delete o[k]; else o[k] = 1; E.setPref('pnOff', Object.keys(o).length ? o : '');
    try { const t = localStorage.getItem('sal_push_token'); if (t) await tokenDoc(t).set({ off: o, updatedAt: Date.now() }, { merge: true }); } catch (e) { }
    E.go(true);
  };
  E.A.pnTest = async () => {
    try { await E.fs.collection('pushOutbox').add({ type: 'test', toEmail: me(), title: '🔔 Test notification', body: 'Notifications are working on this device.', route: 'profile', by: me(), createdAt: Date.now() }); E.toast('Test sent: it should arrive within a few seconds'); } catch (e) { E.toast(E.explain ? E.explain(e) : e.message, 'error'); }
  };
  E.A.pnAnnounce = () => { E.need('editor'); E.modal('📣 Send a notification', `<div class="f">To<select id="an_a"><option value="all">Everyone</option><option value="workers">Workers only</option><option value="staff">Admins &amp; editors only</option></select></div><div class="f">Title<input id="an_t" maxlength="60" placeholder="e.g. Salary day tomorrow"></div><div class="f">Message<textarea id="an_b" maxlength="200" placeholder="Short and clear"></textarea></div><p class="muted">Goes to every phone that turned notifications on.</p>`, '<button class="btn" data-a="close">Cancel</button><button class="btn p" data-a="pnAnnounceSend">Send</button>'); };
  E.A.pnAnnounceSend = () => E.once('pnann', async () => {
    E.need('editor'); const t = E.val('an_t'), b = E.val('an_b'); if (!t || !b) return E.toast('Type a title and a message', 'error');
    await E.fs.collection('pushOutbox').add({ type: 'announce', audience: E.val('an_a') || 'all', title: t, body: b, route: 'dashboard', by: me(), createdAt: Date.now() }); E.log && E.log('Sent notification', 'chat', t); E.closeM(); E.toast('Notification sent', 'success');
  });
  /* the card shown on My Profile */
  E.pushCard = () => {
    const st = E.pushState(), tag = { on: E.tag('ON', 'ok'), off: E.tag('OFF', 'gray'), blocked: E.tag('BLOCKED', 'bad'), unsupported: E.tag('NOT SUPPORTED', 'gray'), 'needs-install': E.tag('INSTALL FIRST', 'gray'), 'not-set-up': E.tag('NOT SET UP', 'gray') }[st];
    const why = { unsupported: 'This browser cannot show push notifications. Chrome or Edge on Android or a computer, and Safari on iPhone (after installing), can.', 'needs-install': 'On iPhone / iPad, first tap Share → <b>Add to Home Screen</b>, open the app from the home screen, then come back here.', 'not-set-up': E.can('admin') ? 'Add the Web Push key and deploy the notification server once. Steps are in <b>docs/PUSH.md</b>.' : 'Notifications are not switched on for the system yet. Ask your administrator.', blocked: 'You blocked notifications for this site. Allow them in your browser or phone settings (site settings → Notifications), then press Turn on.', off: 'Get a pop-up on your phone when your payslip is ready, a loan or advance is recorded, or a message arrives, even when the app is closed.', on: 'This device will show pop-up notifications, even when the app is closed.' }[st];
    return `<div class="card"><h3>🔔 Phone notifications ${tag}</h3><p class="muted" style="margin-bottom:10px">${why}</p>
      ${st === 'on' ? TYPES.map(t => `<label class="tog"><span><b>${t[1]}</b></span><button type="button" class="sw ${off()[t[0]] ? '' : 'on'}" data-a="pnTog" data-id="${t[0]}" role="switch" aria-checked="${!off()[t[0]]}"><i></i></button></label>`).join('') : ''}
      <div class="bar" style="margin-top:10px">${st === 'off' || st === 'blocked' ? '<button class="btn p" data-a="pnEnable">🔔 Turn on notifications</button>' : ''}${st === 'on' ? '<button class="btn" data-a="pnTest">Send me a test</button><button class="btn" data-a="pnDisable">Turn off</button>' : ''}${st === 'needs-install' ? '<button class="btn p" data-a="pwaInstall">📲 How to install</button>' : ''}${E.can('editor') && st !== 'unsupported' && st !== 'not-set-up' ? '<button class="btn" data-a="pnAnnounce">📣 Send a notification</button>' : ''}</div></div>`;
  };
  /* on every sign-in, quietly renew this device's token when notifications are already on */
  E.boots.push(() => { if (E.pushState() === 'on') register(false).catch(() => { }); });
})(window.ERP);
