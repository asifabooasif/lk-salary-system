/* Security: auto sign-out after inactivity, privacy blur when the app goes to the background, and the admin Security Center.
   The inactivity limit is one setting for everybody (Security Center > Auto sign-out); defaults: admin 20 min, editor 30 min, worker 60 min. */
(E => {
  const DEF = { admin: 20, editor: 30, viewer: 60 };
  /* minutes of inactivity before sign-out for the current person (0 = never) */
  E.idleMinutes = () => { const v = (E.D.salarySettings || {}).idleMins; if (v !== undefined && v !== null && v !== '') { const n = +v; if (n === 0) return 0; if (n >= 5) return Math.min(n, 240); } return DEF[E.role] || 60; };

  /* ---------- inactivity timer ---------- */
  let last = Date.now(), warned = false, pill = null;
  const bump = () => { if (!pill) { last = Date.now(); warned = false; } };
  ['pointerdown', 'keydown', 'touchstart', 'scroll', 'wheel'].forEach(t => document.addEventListener(t, bump, { passive: true, capture: true }));
  const hide = () => { if (pill) { pill.remove(); pill = null; } };
  const stay = () => { hide(); last = Date.now(); warned = false; };
  E.A.idleStay = stay;
  setInterval(() => {
    const app = E.$('app'); if (!app || app.style.display === 'none' || !E.role) { hide(); return; }
    const lim = E.idleMinutes() * 60000; if (!lim) { hide(); return; }
    const idle = Date.now() - last;
    if (idle >= lim) { hide(); E.toast('Signed out because you were inactive', 'error'); try { E.log && E.log('Auto sign-out', 'auth', 'inactive for ' + E.idleMinutes() + ' min'); } catch (e) { } setTimeout(() => E.A.logout(), 700); return; }
    if (idle >= lim - 60000 && !pill) { warned = true; pill = document.createElement('div'); pill.className = 'upd idle'; pill.innerHTML = '<span>🔒 Signing out soon for your safety</span><button data-a="idleStay">Stay signed in</button>'; document.body.appendChild(pill); }
    if (pill) { const sec = Math.max(0, Math.ceil((lim - idle) / 1000)); pill.firstChild.textContent = '🔒 Signing out in ' + sec + 's'; }
  }, 5000);
  /* coming back to a phone that slept for longer than the limit: ask for the sign-in again */
  document.addEventListener('visibilitychange', () => {
    const app = E.$('app'); if (document.hidden || !app || app.style.display === 'none' || !E.role) return; const lim = E.idleMinutes() * 60000;
    if (lim && Date.now() - last >= lim) { E.toast('Signed out because you were away', 'error'); setTimeout(() => E.A.logout(), 500); }
  });

  /* ---------- privacy blur in the background / app switcher ---------- */
  const root = document.documentElement;
  const priv = () => { try { return !(E.prefs && E.prefs.noblur); } catch (e) { return true; } };
  document.addEventListener('visibilitychange', () => { if (document.hidden && priv() && E.role) root.classList.add('privacy'); else root.classList.remove('privacy'); });
  addEventListener('blur', () => { if (priv() && E.role && /Android|iPhone|iPad/i.test(navigator.userAgent || '')) root.classList.add('privacy'); });
  addEventListener('focus', () => root.classList.remove('privacy'));
  addEventListener('pageshow', () => root.classList.remove('privacy'));

  /* ---------- Security Center (admin) ---------- */
  E.nav('System', 'security', '🛡', 'Security Center', 'admin');
  const NOW = () => Date.now(), day = 864e5;
  function audit() {
    const f = [], add = (sev, t, d, act) => f.push({ sev, t, d, act }), users = E.D.users || [], ws = E.D.workers || [];
    const admins = users.filter(u => u.role === 'admin' && u.active !== false), edit = users.filter(u => u.role === 'editor' && u.active !== false);
    if (admins.length > 3) add('warn', admins.length + ' administrators', 'The fewer admins, the safer. Keep 1 to 3 and make the rest editors.', '#/users');
    else add('ok', admins.length + ' administrator' + (admins.length === 1 ? '' : 's'), 'Good: admin access is limited.');
    const stale = users.filter(u => u.active !== false && u.role !== 'viewer' && u.lastLoginAt && NOW() - new Date(u.lastLoginAt) > 90 * day);
    if (stale.length) add('warn', stale.length + ' staff account(s) not used for 90+ days', stale.slice(0, 4).map(u => u.name || u.email).join(', ') + '. Suspend accounts nobody needs.', '#/users');
    const never = users.filter(u => u.active !== false && !u.lastLoginAt && u.role !== 'viewer'); if (never.length) add('info', never.length + ' staff account(s) never signed in', never.slice(0, 4).map(u => u.name || u.email).join(', '), '#/users');
    const mixed = ws.filter(w => w.email && w.email !== String(w.email).trim().toLowerCase()); if (mixed.length) add('bad', mixed.length + ' worker e-mail(s) are not lower-case', mixed.slice(0, 3).map(w => w.name).join(', ') + '. The strict privacy rules need lower-case e-mails.', 'fixEmails');
    const noMail = ws.filter(w => (w.status || 'Active') === 'Active' && !w.email); if (noMail.length) add('info', noMail.length + ' active worker(s) have no e-mail', 'They cannot sign in, see their payslips or get notifications: ' + noMail.slice(0, 4).map(w => w.name).join(', '), '#/workers');
    const dup = {}; ws.forEach(w => { const e = String(w.email || '').toLowerCase(); if (e) dup[e] = (dup[e] || 0) + 1; }); const dups = Object.keys(dup).filter(e => dup[e] > 1); if (dups.length) add('bad', 'Same e-mail on more than one worker', dups.slice(0, 3).join(', '), '#/workers');
    const orphan = ws.map(w => String(w.email || '').toLowerCase()).filter(e => e && !users.some(u => String(u.email || u.id).toLowerCase() === e)); if (orphan.length) add('info', orphan.length + ' worker e-mail(s) have no login yet', 'Create their login in Users so they can sign in.', '#/users');
    const m = E.idleMinutes(); if (!m) add('bad', 'Auto sign-out is OFF', 'Anyone who leaves the app open stays signed in. Set a limit below.', ''); else add('ok', 'Auto sign-out after ' + m + ' min of inactivity', 'Phones that sleep longer than that ask for sign-in again.');
    add('info', 'Privacy rules: check once', 'Make sure the STRICT rules are published, so a worker can never download colleagues\' pay. Steps and a 1-minute test are in docs/SECURITY.md.', '');
    const pend = users.filter(u => u.active === false); if (pend.length) add('ok', pend.length + ' suspended account(s)', 'Suspended people are signed out immediately and cannot come back in.');
    const o = { bad: 0, warn: 1, info: 2, ok: 3 }; f.sort((a, b) => o[a.sev] - o[b.sev]);
    const score = Math.max(0, 100 - f.reduce((s, x) => s + ({ bad: 18, warn: 7, info: 1 }[x.sev] || 0), 0)); return { f, score };
  }
  E.securityAudit = audit;
  E.A.fixEmails = () => E.once('fxem', async () => {
    E.need('admin'); const ws = (E.D.workers || []).filter(w => w.email && w.email !== String(w.email).trim().toLowerCase()); if (!ws.length) return E.toast('Nothing to fix', 'success');
    const b = E.batch(); ws.forEach(w => b.update(E.ref('workers', w.id), { email: String(w.email).trim().toLowerCase() })); await b.commit(); E.log && E.log('Normalised worker e-mails', 'worker', ws.length + ' record(s)'); E.toast(ws.length + ' e-mail(s) fixed', 'success'); E.go(true);
  });
  E.A.idleSave = () => E.once('idl', async () => { E.need('admin'); const v = E.val('sec_idle'); await E.fs.collection('salarySettings').doc('config').set({ idleMins: v === '' ? null : +v }, { merge: true }); E.toast('Saved', 'success'); });
  const icon = { bad: '🚨', warn: '⚠️', info: '💡', ok: '✅' };
  E.route('security', 'Security Center', () => {
    const a = audit(), col = a.score >= 85 ? '#34d399' : a.score >= 60 ? '#fbbf24' : '#f87171', c = 2 * Math.PI * 45, off = c * (1 - a.score / 100), cur = E.idleMinutes();
    return `<div class="ai-hero" style="margin-bottom:14px"><div class="ai-orb">🛡</div><div style="flex:1;min-width:230px"><h2>Security Center</h2><p>Who can get in, how long the app stays open, and whether workers can only see their own pay.</p></div><div class="ai-ring"><svg viewBox="0 0 100 100"><circle class="bg" cx="50" cy="50" r="45"/><circle class="fg" cx="50" cy="50" r="45" style="--c:${c.toFixed(1)};--o:${off.toFixed(1)};stroke:${col}"/></svg><b>${a.score}</b><small>SECURITY</small></div></div>
      <div class="ai-grid"><div class="ai-card"><h3>🔎 Findings</h3>${a.f.map((x, i) => `<div class="ai-f ${x.sev}" style="animation-delay:${i * 40}ms"><i>${icon[x.sev]}</i><div><b>${E.esc(x.t)}</b><span>${E.esc(x.d)}${x.act === 'fixEmails' ? ' · <a class="lnk" href="#" data-a="fixEmails">Fix now</a>' : x.act ? ` · <a class="lnk" href="${x.act}">Open →</a>` : ''}</span></div></div>`).join('')}</div>
      <div class="ai-card"><h3>⏱ Auto sign-out</h3><p class="muted" style="margin-bottom:10px">Minutes of inactivity before a person is signed out. Leave empty for the defaults (admin ${DEF.admin}, editor ${DEF.editor}, worker ${DEF.viewer}). 0 turns it off (not recommended).</p><div class="f">Minutes (5 to 240, or 0)<input id="sec_idle" type="number" min="0" max="240" value="${E.D.salarySettings && E.D.salarySettings.idleMins != null ? E.esc(E.D.salarySettings.idleMins) : ''}" placeholder="default"></div><div class="bar"><button class="btn p" data-a="idleSave">Save</button></div><p class="muted" style="margin-top:8px">Right now: ${cur ? cur + ' minutes' : 'off'}.</p></div>
      <div class="ai-card"><h3>🔐 What protects this app</h3>${[['Sign-in', 'Google or e-mail with the roles you set in Users. Suspended people are signed out at once.'], ['Wrong passwords', 'The form locks for 30 s, then 1, 2 and 5 minutes after 5 wrong tries.'], ['Inactivity', 'Auto sign-out with a 60-second warning, also after a phone sleeps.'], ['Background', 'The screen is blurred in the app switcher.'], ['Dangerous actions', 'Deletes and reversals ask for the security code.'], ['Activity Log', 'Every sign-in, sign-out and change is recorded with who and when.'], ['Workers\' data', 'A worker\'s phone only requests their own records. The strict rules make that unbreakable on the server (docs/SECURITY.md).']].map(r => `<div class="pr-row"><span>${r[0]}</span><b style="font-weight:500;max-width:62%">${r[1]}</b></div>`).join('')}</div></div>`;
  });
})(window.ERP);
