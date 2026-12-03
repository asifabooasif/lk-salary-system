/* Sign-in gate + roles.
   Roles live in Firestore  userRoles/<lowercase email>  { email, role: admin|editor|viewer, active, name }  (same collection as the old app).
   The default admin (E.cfg.defaultAdmin) is built in and can never be locked out.
   An admin or editor sees every worker. A viewer sees only the worker record whose Email equals their own login email. */
(E => {
  E.boots = []; /* functions run once after sign-in and data load: E.boots.push(async () => {...}) */
  const gateEl = () => E.$('gate');
  const LOGO = `<div class="gl"><div class="glogo">👞</div><h2>Lanka Shoe</h2><div class="muted">Salary Management</div></div>`;
  const GSVG = '<svg width="20" height="20" viewBox="0 0 24 24"><path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/><path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/><path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/><path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/></svg>';

  /* time-of-day greeting in English, Sinhala or Tamil (choose in My Profile) */
  const HELLO = { en: ['Good morning', 'Good afternoon', 'Good evening'], si: ['සුභ උදෑසනක්', 'සුභ දහවලක්', 'සුභ සන්ධ්‍යාවක්'], ta: ['காலை வணக்கம்', 'மதிய வணக்கம்', 'மாலை வணக்கம்'] };
  E.hello = (name, lang) => {
    let l = lang || (E.prefs && E.prefs.lang); if (!l) { try { l = (JSON.parse(localStorage.getItem('sal_prefs') || '{}') || {}).lang; } catch (e) { } } l = HELLO[l] ? l : 'en';
    const h = new Date().getHours(), i = h < 12 ? 0 : h < 17 ? 1 : 2; return { text: HELLO[l][i], emoji: ['☀️', '🌤️', '🌙'][i], part: ['morning', 'afternoon', 'evening'][i] };
  };

  /* ---------- smooth sign-in: tick on the button, welcome splash while the data loads, then the app fades in ---------- */
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const still = () => { try { const c = document.documentElement.classList; return (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) || c.contains('calm') || c.contains('lite'); } catch (e) { return false; } };
  const cap1 = x => { x = String(x || '').trim().split(/\s+/)[0].toLowerCase(); return x.charAt(0).toUpperCase() + x.slice(1); };
  let wlState = null;
  E.welcomeShow = name => {
    const g = gateEl(); g.style.display = 'flex'; E.$('app').style.display = 'none';
    let fresh = false; try { fresh = sessionStorage.getItem('sal_fresh') === '1'; sessionStorage.removeItem('sal_fresh'); } catch (e) { }
    const nm = cap1(name) || localStorage.getItem('sal_last_name') || '', hi = E.hello(nm), fl = E.festLine ? E.festLine().replace(/^ · /, '') : '', min = still() ? 0 : fresh ? 1500 : 650;
    g.innerHTML = `<div class="wl" style="--wl:${(min || 600) / 1000 + .2}s" role="status"><div class="wl-orb"><svg viewBox="0 0 100 100" aria-hidden="true"><circle class="wl-bg" cx="50" cy="50" r="44"/><circle class="wl-fg" cx="50" cy="50" r="44"/><path class="wl-tick" d="M31 52l14 14 26-30"/></svg></div><h2 id="wl_h">${E.esc(hi.text)}${nm ? ', ' + E.esc(nm) : ''} ${hi.emoji}</h2><p id="wl_p">${E.esc(fl || 'Getting your workspace ready…')}</p><div class="wl-bar"><i></i></div></div>`;
    wlState = { t: Date.now(), min };
  };
  E.welcomeName = name => { const h = E.$('wl_h'); if (h && name) { const hi = E.hello(name); h.textContent = hi.text + ', ' + name + ' ' + hi.emoji; } };
  E.welcomeDone = async () => {
    if (!wlState) return; const left = wlState.min - (Date.now() - wlState.t); if (left > 0) await sleep(left);
    const g = gateEl(); if (!still()) { g.classList.add('wl-out'); await sleep(380); } g.classList.remove('wl-out'); wlState = null;
  };

  E.gate = (state, msg) => {
    wlState = null;
    const g = gateEl(); g.style.display = 'flex'; E.$('app').style.display = 'none';
    const card = h => `<div class="gc">${LOGO}${h}</div>`;
    if (state === 'loading') g.innerHTML = card(`<div class="gsp"></div><p class="muted" style="text-align:center">${E.esc(msg || 'Loading…')}</p>`);
    else if (state === 'signin') {
      const nm = localStorage.getItem('sal_last_name') || '', hi = E.hello(nm);
      g.innerHTML = `<div class="gs"><section class="gs-hero"><div class="gs-brand"><span class="glogo">👞</span><b>Lanka Shoe</b></div>
        <h1>${E.esc(hi.text)}${nm ? ',<br>' + E.esc(nm) : ''} <span class="gwave">${hi.emoji}</span></h1><p>Salary, loans and advances in one calm, private place.</p>
        <ul class="gs-feat"><li><i>🔒</i><span><b>Private by design</b>Only you see your own pay</span></li><li><i>🤖</i><span><b>Your AI assistant</b>Ask about your salary any time</span></li><li><i>📱</i><span><b>Works like an app</b>Install it on your phone</span></li></ul></section>
        <section class="gc"><div class="gh">${nm ? `<span class="gav" style="background:linear-gradient(135deg,hsl(${hue(nm)} 70% 52%),hsl(${(hue(nm) + 50) % 360} 70% 42%))">${E.esc(nm.charAt(0).toUpperCase())}</span>` : ''}<div><h3>${nm ? 'Welcome back' : 'Welcome'}</h3><p class="muted">Sign in to continue</p></div></div>
        ${navigator.onLine === false ? '<div class="gerr">📴 You are offline. Connect to the internet to sign in.</div>' : ''}<div class="gerr" id="g_err" role="alert"${msg ? '' : ' style="display:none"'}>${E.esc(msg || '')}</div>
        <button class="btn gbtn" data-a="gGoogle">${GSVG}<span>Continue with Google</span></button>
        <div class="gdiv"><span>or use your email</span></div>
        <label class="fl"><input id="g_e" type="email" placeholder=" " autocomplete="username" inputmode="email" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="next"><span>Email address</span></label>
        <label class="fl"><input id="g_p" type="password" placeholder=" " autocomplete="current-password" enterkeyhint="go"><span>Password</span><button type="button" class="eye" data-a="gShowPw" aria-label="Show password">👁</button></label><div class="gcaps" id="g_caps" style="display:none">⇪ Caps Lock is on</div>
        <div class="grow"><label class="rm"><input type="checkbox" id="g_r" checked> Remember my email</label><a href="#" data-a="gReset" class="lnk">Forgot password?</a></div>
        <button class="btn p gbig" data-a="gEmail">Sign in</button>
        <p class="gfoot">${nm ? `Not ${E.esc(nm)}? <a href="#" data-a="gForget" class="lnk">Use another account</a><br>` : ''}Need access? Ask your administrator.<br><a href="#" data-a="gTour" class="lnk">✨ Take the tour</a> · <a href="#" data-a="hardRefresh" class="lnk">🔄 Refresh app</a><br><span>🔒 Secured by Google Firebase</span></p></section></div>`;
      if (lockLeft() > 0) lockUi();
      const em = localStorage.getItem('sal_email'), ei = E.$('g_e'), fine = !(window.matchMedia && matchMedia('(pointer:coarse)').matches); if (em && ei) { ei.value = em; const pi = E.$('g_p'); if (fine && pi && pi.focus) pi.focus(); } else if (fine && ei && ei.focus) ei.focus();
    }
    else if (state === 'denied') g.innerHTML = card(`<div class="gerr">${E.esc(msg || 'This account has no access.')}</div><p class="muted" style="margin:10px 0 14px">Signed in as <b>${E.esc(E.auth.currentUser?.email || '')}</b>. Ask the administrator to add this email under Users &amp; Access.</p><button class="btn" data-a="logout" style="width:100%">Sign out</button>`);
    else if (state === 'verify') g.innerHTML = card(`<div class="gerr" style="background:#fef3c7;color:#92400e">Please verify your email address first.</div><p class="muted" style="margin:10px 0 14px">We need to confirm <b>${E.esc(E.auth.currentUser?.email || '')}</b> belongs to you. Tap the button, open the email we send, click the link, then come back and tap “I have verified”.</p><button class="btn p" data-a="gSendVerify" style="width:100%;margin-bottom:8px">Send verification email</button><button class="btn" data-a="gRecheck" style="width:100%;margin-bottom:8px">I have verified</button><button class="btn" data-a="logout" style="width:100%">Sign out</button>`);
    else g.innerHTML = card(`<div class="gerr">${E.esc(msg || 'Something went wrong')}</div><button class="btn p" data-a="gRetry" style="width:100%;margin-top:12px">Try again</button>`);
  };
  const authErr = e => ({
    'auth/popup-blocked': 'The pop-up was blocked. Allow pop-ups for this site and try again.', 'auth/popup-closed-by-user': 'The sign-in window was closed.',
    'auth/unauthorized-domain': 'This web address is not authorised in Firebase (Authentication → Settings → Authorized domains).',
    'auth/operation-not-allowed': 'This sign-in method is not enabled in Firebase.', 'auth/network-request-failed': 'No internet connection.',
    'auth/wrong-password': 'Wrong email or password.', 'auth/user-not-found': 'Wrong email or password.', 'auth/invalid-credential': 'Wrong email or password.',
    'auth/invalid-email': 'That email address is not valid.', 'auth/too-many-requests': 'Too many attempts. Wait a few minutes or reset your password.', 'auth/user-disabled': 'This account has been disabled.'
  }[e.code] || e.message);

  const hue = x => { let h = 0; for (const c of String(x)) h = (h * 31 + c.charCodeAt(0)) % 360; return h; };
  /* sign-in feedback without redrawing the form: spinner on the button, inline red message, a little shake */
  const busy = on => { const c = document.querySelector('#gate .gc'); if (c) c.classList.toggle('busy', on); ['g_e', 'g_p'].forEach(id => { const x = E.$(id); if (x) x.disabled = on; }); };
  const fail = m => { try { sessionStorage.removeItem('sal_fresh'); } catch (e) { } busy(false); const e = E.$('g_err'), c = document.querySelector('#gate .gc'); if (!e) return E.gate('signin', m); e.textContent = m; e.style.display = ''; if (c) { c.classList.remove('shake'); void c.offsetWidth; c.classList.add('shake'); } };
  /* repeated wrong passwords lock the form for a while (30 s, then 1, 2, 5 minutes). Firebase also rate-limits on its side. */
  const LOCK = 'sal_lock', lockInfo = () => { try { const o = JSON.parse(localStorage.getItem(LOCK) || '{}'); return { n: o.n || 0, until: o.until || 0 }; } catch (e) { return { n: 0, until: 0 }; } };
  const lockLeft = () => Math.max(0, Math.ceil((lockInfo().until - Date.now()) / 1000));
  const strike = () => { const o = lockInfo(), n = o.n + 1, secs = n >= 5 ? [30, 60, 120, 300][Math.min(n - 5, 3)] : 0; try { localStorage.setItem(LOCK, JSON.stringify({ n, until: secs ? Date.now() + secs * 1000 : 0 })); } catch (e) { } return secs; };
  const clearStrikes = () => { try { localStorage.removeItem(LOCK); } catch (e) { } };
  let lockTimer = 0;
  const lockUi = () => { clearInterval(lockTimer); const tick = () => { const left = lockLeft(), e = E.$('g_err'); if (!e) return clearInterval(lockTimer); if (left > 0) { e.textContent = '🔒 Too many wrong tries. Try again in ' + left + 's.'; e.style.display = ''; ['g_e', 'g_p'].forEach(id => { const x = E.$(id); if (x) x.disabled = true; }); const b = document.querySelector('#gate .gbig'); if (b) b.disabled = true; } else { clearInterval(lockTimer); ['g_e', 'g_p'].forEach(id => { const x = E.$(id); if (x) x.disabled = false; }); const b = document.querySelector('#gate .gbig'); if (b) b.disabled = false; e.style.display = 'none'; } }; tick(); lockTimer = setInterval(tick, 1000); };
  E.authLock = { left: lockLeft, strike, clear: clearStrikes };
  E.A.gGoogle = async () => {
    if (navigator.onLine === false) return fail('You are offline. Connect to the internet to sign in.');
    try { sessionStorage.setItem('sal_fresh', '1'); } catch (e) { }
    busy(true); const p = new firebase.auth.GoogleAuthProvider(); p.setCustomParameters({ prompt: 'select_account' });
    try { await E.auth.signInWithPopup(p); }
    catch (e) { if (e.code === 'auth/popup-blocked' || e.code === 'auth/operation-not-supported-in-this-environment') { try { await E.auth.signInWithRedirect(p); return; } catch (e2) { e = e2; } } if (e.code === 'auth/popup-closed-by-user' || e.code === 'auth/cancelled-popup-request') return busy(false); fail(authErr(e)); }
  };
  E.A.gEmail = async () => {
    const em = (E.val('g_e') || '').toLowerCase(), pw = (E.$('g_p') || {}).value || '';
    if (!em) { const x = E.$('g_e'); if (x && x.focus) x.focus(); return fail('Enter your email address'); }
    if (!/^\S+@\S+\.\S+$/.test(em)) return fail('That email address does not look right');
    if (!pw) { const x = E.$('g_p'); if (x && x.focus) x.focus(); return fail('Enter your password'); }
    if (navigator.onLine === false) return fail('You are offline. Connect to the internet to sign in.');
    try { if (E.$('g_r') && E.$('g_r').checked) localStorage.setItem('sal_email', em); else localStorage.removeItem('sal_email'); } catch (e) { }
    if (lockLeft() > 0) return lockUi();
    try { sessionStorage.setItem('sal_fresh', '1'); } catch (e) { }
    busy(true); try { await E.auth.signInWithEmailAndPassword(em, pw); clearStrikes(); } catch (e) { if (/wrong-password|invalid-credential|invalid-login|user-not-found/.test(String(e && e.code))) { const secs = strike(); fail(authErr(e)); if (secs) lockUi(); } else fail(authErr(e)); const x = E.$('g_p'); if (x && x.select) { x.select(); } }
  };
  /* "not showing the latest version?": remove the saved copy of the app on this device and load everything fresh */
  E.A.hardRefresh = async ev => { if (ev && ev.preventDefault) ev.preventDefault(); try { const rs = navigator.serviceWorker ? await navigator.serviceWorker.getRegistrations() : []; await Promise.all(rs.map(r => r.unregister())); const ks = window.caches ? await caches.keys() : []; await Promise.all(ks.map(k => caches.delete(k))); } catch (e) { } location.href = location.pathname + '?r=' + Date.now(); };
  E.A.gShowPw = () => { const p = E.$('g_p'); if (!p) return; const show = p.type === 'password'; p.type = show ? 'text' : 'password'; };
  E.A.gForget = ev => { if (ev && ev.preventDefault) ev.preventDefault(); localStorage.removeItem('sal_email'); localStorage.removeItem('sal_last_name'); E.gate('signin'); };
  document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target && (e.target.id === 'g_e' || e.target.id === 'g_p')) { e.preventDefault(); const p = E.$('g_p'); if (e.target.id === 'g_e' && p && !p.value && p.focus) p.focus(); else E.A.gEmail(); } });
  ['keydown', 'keyup'].forEach(t => document.addEventListener(t, e => { if (e.target && e.target.id === 'g_p' && e.getModifierState) { const c = E.$('g_caps'); if (c) c.style.display = e.getModifierState('CapsLock') ? '' : 'none'; } }));
  E.A.gReset = async ev => {
    if (ev && ev.preventDefault) ev.preventDefault();
    const em = E.val('g_e') || prompt('Enter your email address:'); if (!em) return;
    try { await E.auth.sendPasswordResetEmail(em); E.toast('Password reset email sent (check spam too)', 'success'); } catch (e) { E.toast(authErr(e), 'error'); }
  };
  E.A.gSendVerify = async () => { try { await E.auth.currentUser.sendEmailVerification(); E.toast('Verification email sent', 'success'); } catch (e) { E.toast(authErr(e), 'error'); } };
  E.A.gRecheck = async () => { try { await E.auth.currentUser.reload(); await E.auth.currentUser.getIdToken(true); if (E.auth.currentUser.emailVerified) return resolveAccess(E.auth.currentUser); E.toast('Not verified yet', 'error'); } catch (e) { E.toast(authErr(e), 'error'); } };
  E.A.gRetry = () => location.reload();
  E.A.logout = async () => { try { sessionStorage.removeItem('sal_li'); if (E.me && E.me.email) await Promise.race([E.log('Signed out', 'auth', E.role), new Promise(r => setTimeout(r, 900))]); } catch (e) { } E.stopData(); try { await E.auth.signOut(); } catch (e) { } location.hash = ''; location.reload(); };

  let roleWatch = null, started = false;
  async function resolveAccess(u) {
    const email = (u.email || '').toLowerCase(), isDef = email === E.cfg.defaultAdmin.toLowerCase();
    if (!u.emailVerified) return E.gate('verify');
    { const gc = document.querySelector('#gate .gc'); if (gc && E.$('g_e')) { gc.classList.add('ok'); const b = gc.querySelector('.gbig'); if (b) b.textContent = '✓ Signed in'; if (!still()) await sleep(480); } }
    E.welcomeShow((u.displayName || '').split(' ')[0]);
    let doc = null;
    try { const s = await E.fs.collection(E.cfg.usersCol).doc(email).get(); if (s.exists) doc = s.data(); }
    catch (e) { if (!isDef) return E.gate('error', E.explain(e)); }
    if (!isDef && (!doc || doc.active === false || !['admin', 'editor', 'viewer'].includes(doc.role))) return E.gate('denied', doc && doc.active === false ? 'Your access has been suspended.' : 'This account has no access to the salary system.');
    E.role = isDef ? 'admin' : doc.role;
    E.me = { uid: u.uid, email: u.email, name: (doc && doc.name) || u.displayName || (u.email || '').split('@')[0], photo: u.photoURL || '' };
    E.welcomeName(cap1(E.me.name));
    E.prevLogin = (doc && doc.lastLoginAt) || '';
    /* keep own profile fresh; the default admin gets a visible entry in the users list */
    try { await E.fs.collection(E.cfg.usersCol).doc(email).set(isDef && !doc ? { email, role: 'admin', active: true, name: E.me.name, lastLoginAt: new Date().toISOString(), addedBy: 'system' } : { lastLoginAt: new Date().toISOString() }, { merge: true }); } catch (e) { /* not critical */ }
    if (started) return;
    started = true;
    /* live watch: if an admin removes or suspends this person, they are signed out at once */
    if (roleWatch) roleWatch();
    roleWatch = E.fs.collection(E.cfg.usersCol).doc(email).onSnapshot(s => {
      if (isDef) return;
      const d = s.exists ? s.data() : null;
      if (!d || d.active === false) { E.toast('Your access was removed', 'error'); setTimeout(() => E.A.logout(), 1200); }
      else if (d.role !== E.role) { E.role = d.role; E.toast('Your role changed to ' + d.role + '. Reloading…'); setTimeout(() => location.reload(), 1200); }
    }, () => { });
    try { await E.startData(); } catch (e) { return E.gate('error', E.explain(e)); }
    for (const b of E.boots) { try { await b(); } catch (e) { console.error('boot', e); } }
    await E.welcomeDone();
    gateEl().style.display = 'none'; E.$('app').style.display = ''; { const a = E.$('app'); if (a.classList) { a.classList.add('enter'); setTimeout(() => a.classList.remove('enter'), 800); } }
    E.logSignIn(u);
    E.$('acctBtn').textContent = (E.me.name || '?').charAt(0).toUpperCase();
    E.go();
  }

  E.boot = () => {
    if (location.protocol === 'file:') return E.gate('error', 'Sign-in needs the system’s web address (your GitHub Pages link or localhost). Open it from there instead of double-clicking index.html.');
    if (typeof firebase === 'undefined') return E.gate('error', 'Could not load Firebase. Check your internet connection and reload.');
    E.gate('loading', 'Starting…');
    try { E.fsInit(); } catch (e) { return E.gate('error', E.explain(e)); }
    E.auth.onAuthStateChanged(u => { if (!u) { started = false; E.gate('signin'); return; } resolveAccess(u).catch(e => E.gate('error', E.explain(e))); });
    E.auth.getRedirectResult().catch(e => E.gate('signin', authErr(e)));
  };

  /* sign-in / sign-out go into the Activity Log: who, which role, Google or e-mail, and the device */
  const deviceInfo = () => { const u = navigator.userAgent || '', os = /android/i.test(u) ? 'Android' : /iphone/i.test(u) ? 'iPhone' : /ipad/i.test(u) ? 'iPad' : /windows/i.test(u) ? 'Windows' : /mac/i.test(u) ? 'Mac' : /linux/i.test(u) ? 'Linux' : 'Device', br = /edg\//i.test(u) ? 'Edge' : /opr\/|opera/i.test(u) ? 'Opera' : /firefox|fxios/i.test(u) ? 'Firefox' : /chrome|crios/i.test(u) ? 'Chrome' : /safari/i.test(u) ? 'Safari' : 'Browser', app = (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone ? ' (installed app)' : ''; return os + ' · ' + br + app; };
  E.logSignIn = u => { try { if (sessionStorage.getItem('sal_li')) return; sessionStorage.setItem('sal_li', '1'); const pid = ((u && u.providerData) || [])[0]; E.log('Signed in', 'auth', [E.role, pid && pid.providerId === 'google.com' ? 'Google' : 'E-mail & password', deviceInfo()].join(' · ')); } catch (e) { } };

  /* account menu (top right) */
  E.A.acctMenu = () => {
    const perm = 'Notification' in window ? Notification.permission : 'unsupported';
    E.modal('My account', `
      <div style="display:flex;gap:12px;align-items:center;margin-bottom:16px"><div class="av">${E.esc((E.me.name || '?').charAt(0).toUpperCase())}</div><div><b>${E.esc(E.me.name)}</b><div class="muted">${E.esc(E.me.email)}</div><div>${E.tag(E.role.toUpperCase(), E.role === 'admin' ? 'bad' : E.role === 'editor' ? 'ok' : 'gray')}</div></div></div>
      <div class="f">Display name (shown in chat and the activity log)<input id="ac_n" value="${E.esc(E.me.name)}"></div>
      <div class="bar"><button class="btn" data-a="theme">🌓 Dark / light</button>
      ${perm === 'default' ? '<button class="btn" data-a="askNotify">🔔 Allow notifications</button>' : ''}
      <button class="btn" data-a="pwReset">🔑 Send password reset email</button></div>
      <p class="muted">Version ${E.cfg.version}. Your role is set by an administrator.</p>`,
      `<button class="btn d" data-a="logout">Sign out</button><button class="btn p" data-a="saveName">Save name</button>`);
  };
  E.A.saveName = async () => {
    const n = E.val('ac_n'); if (!n) return;
    try { await E.fs.collection(E.cfg.usersCol).doc(E.me.email.toLowerCase()).set({ name: n }, { merge: true }); E.me.name = n; E.closeM(); E.toast('Saved', 'success'); } catch (e) { E.toast(E.explain(e), 'error'); }
  };
  E.A.pwReset = async () => { try { await E.auth.sendPasswordResetEmail(E.me.email); E.toast('Reset email sent', 'success'); } catch (e) { E.toast(authErr(e), 'error'); } };
  E.A.askNotify = async () => { try { const p = await Notification.requestPermission(); E.toast(p === 'granted' ? 'Notifications on' : 'Notifications blocked', p === 'granted' ? 'success' : 'error'); } catch (e) { } E.closeM(); };
  E.notify = (title, body) => { try { if ('Notification' in window && Notification.permission === 'granted' && document.hidden) new Notification(title, { body, icon: 'icons/icon-192.png' }); } catch (e) { } };
})(window.ERP);
