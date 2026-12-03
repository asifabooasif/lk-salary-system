/* My Profile + personal settings + the greeting banner on the Dashboard.
   Settings and the photo are saved on THIS device (localStorage); the display name is saved to your account as before. */
(E => {
  const KEY = 'sal_prefs', ACC = { blue: ['#1d4ed8', '#6b9bff'], teal: ['#0f766e', '#2dd4bf'], violet: ['#6d28d9', '#a78bfa'], rose: ['#be123c', '#fb7185'], amber: ['#b45309', '#fbbf24'], green: ['#047857', '#34d399'] };
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { return {}; } };
  E.prefs = load();
  const html = document.documentElement, dark = () => html.dataset.theme === 'dark';
  function apply() {
    const p = E.prefs, a = ACC[p.accent];
    if (a) { const c = a[dark() ? 1 : 0]; html.style.setProperty('--ac', c); html.style.setProperty('--acs', `color-mix(in srgb, ${c} ${dark() ? 22 : 12}%, transparent)`); } else { html.style.removeProperty('--ac'); html.style.removeProperty('--acs'); }
    html.classList.toggle('calm', !!p.calm);
    if (p.theme === 'light' || p.theme === 'dark') html.dataset.theme = p.theme === 'dark' ? 'dark' : 'professional';
    else if (p.theme === 'auto' && window.matchMedia) html.dataset.theme = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'professional';
    if (E.fabRefresh) E.fabRefresh();
    if (E.festRefresh) E.festRefresh();
  }
  E.setPref = (k, v) => { if (v === '' || v === null) delete E.prefs[k]; else E.prefs[k] = v; try { localStorage.setItem(KEY, JSON.stringify(E.prefs)); } catch (e) { } apply(); };
  apply();
  const th = E.A.theme; E.A.theme = (...a) => { E.prefs.theme && delete E.prefs.theme; th(...a); try { localStorage.setItem(KEY, JSON.stringify(E.prefs)); } catch (e) { } apply(); };

  /* ---------- names, avatar ---------- */
  const cap = s => String(s || '').trim().split(/\s+/)[0].toLowerCase().replace(/^./, c => c.toUpperCase());
  const myW = () => ((E.myWorkers && E.myWorkers()) || [])[0] || null;
  E.firstName = () => E.prefs.dispName ? cap(E.prefs.dispName) : cap((myW() && myW().name) || (E.me && E.me.name) || '');
  const photoKey = () => 'sal_photo_' + ((E.me && E.me.email) || '').toLowerCase();
  const photo = () => { try { return localStorage.getItem(photoKey()) || ''; } catch (e) { return ''; } };
  const hue = s => { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) % 360; return h; };
  E.avatar = (px, cls) => { const n = (E.me && (E.me.name || E.me.email)) || '?', ph = photo(); px = px || 40;
    return ph ? `<span class="pav ${cls || ''}" style="width:${px}px;height:${px}px;background-image:url(${ph})"></span>` : `<span class="pav ${cls || ''}" style="width:${px}px;height:${px}px;font-size:${Math.round(px * .42)}px;background:linear-gradient(135deg,hsl(${hue(n)} 70% 52%),hsl(${(hue(n) + 50) % 360} 70% 42%))">${E.esc(String(n).charAt(0).toUpperCase())}</span>`; };
  E.boots.push(() => { try { localStorage.setItem('sal_last_name', E.firstName()); } catch (e) { } const b = E.$('acctBtn'); if (b) { b.innerHTML = E.avatar(26); b.classList.add('avbtn'); } });
  E.A.acctMenu = () => { location.hash = '#/profile'; };

  /* ---------- photo upload: shrink to 192px so it stays tiny ---------- */
  E.hooks.push(e => {
    const t = e.target; if (!t || t.id !== 'pr_file' || e.type !== 'change' || !t.files || !t.files[0]) return;
    const f = t.files[0], r = new FileReader(); r.onload = () => { const im = new Image(); im.onload = () => {
      const c = document.createElement('canvas'), s = Math.min(im.width, im.height), n = 192; c.width = c.height = n; c.getContext('2d').drawImage(im, (im.width - s) / 2, (im.height - s) / 2, s, s, 0, 0, n, n);
      try { localStorage.setItem(photoKey(), c.toDataURL('image/jpeg', .82)); E.toast('Photo updated', 'success'); } catch (x) { E.toast('Could not save the photo', 'error'); } const b = E.$('acctBtn'); if (b) b.innerHTML = E.avatar(26); E.go(true); }; im.onerror = () => E.toast('That file is not a picture', 'error'); im.src = r.result; }; r.readAsDataURL(f);
  });
  E.A.prPhotoDel = () => { try { localStorage.removeItem(photoKey()); } catch (e) { } const b = E.$('acctBtn'); if (b) b.innerHTML = E.avatar(26); E.go(true); };
  E.A.prPick = () => { const f = E.$('pr_file'); if (f) f.click(); };
  E.A.prSet = v => { const i = v.indexOf('|'); E.setPref(v.slice(0, i), v.slice(i + 1)); E.go(true); };
  E.A.prTog = k => { E.setPref(k, E.prefs[k] ? '' : 1); E.go(true); };
  E.A.prName = async () => {
    const n = E.val('pr_n'); if (!n) return; try { await E.fs.collection(E.cfg.usersCol).doc(E.me.email.toLowerCase()).set({ name: n }, { merge: true }); E.me.name = n; E.toast('Saved', 'success'); E.go(true); } catch (e) { E.toast(E.explain(e), 'error'); }
  };
  E.A.prDisp = () => { E.setPref('dispName', E.val('pr_d')); E.toast('Greeting name saved', 'success'); E.go(true); };
  E.A.prReset = () => { Object.keys(E.prefs).forEach(k => delete E.prefs[k]); try { localStorage.removeItem(KEY); localStorage.removeItem(photoKey()); localStorage.removeItem('sal_fab'); } catch (e) { } apply(); E.go(true); E.toast('This device\'s settings were cleared', 'success'); };

  /* ---------- profile page ---------- */
  E.nav('Overview', 'profile', '👤', 'My Profile', 'viewer');
  const ring = (pc, label) => { const c = 2 * Math.PI * 45, o = c * (1 - pc / 100); return `<div class="ai-ring" style="width:96px;height:96px;flex-basis:96px"><svg viewBox="0 0 100 100"><circle class="bg" cx="50" cy="50" r="45" style="stroke:var(--bd)"/><circle class="fg" cx="50" cy="50" r="45" style="--c:${c.toFixed(1)};--o:${o.toFixed(1)};stroke:var(--ac)"/></svg><b style="font-size:20px;color:var(--t)">${pc}%</b></div>`; };
  const tenure = d => { if (!d) return '—'; const a = new Date(d), n = new Date(); let m = (n.getFullYear() - a.getFullYear()) * 12 + n.getMonth() - a.getMonth(); if (n.getDate() < a.getDate()) m--; if (m < 0) return 'Starts soon'; const y = Math.floor(m / 12); m %= 12; return (y ? y + ' yr ' : '') + m + ' mo'; };
  const mask = s => { s = String(s || ''); return s.length > 4 ? '•••• ' + s.slice(-4) : s || '—'; };
  const row = (a, b) => `<div class="pr-row"><span>${a}</span><b>${b || '—'}</b></div>`;
  const seg = (k, opts, cur) => `<div class="seg">${opts.map(o => `<button class="${cur === o[0] ? 'on' : ''}" data-a="prSet" data-id="${k}|${o[0]}">${o[1]}</button>`).join('')}</div>`;
  const tog = (k, label, sub, inv) => { const on = inv ? !E.prefs[k] : !!E.prefs[k]; return `<label class="tog"><span><b>${label}</b><small>${sub}</small></span><button type="button" class="sw ${on ? 'on' : ''}" data-a="prTog" data-id="${k}" role="switch" aria-checked="${on}"><i></i></button></label>`; };
  E.route('profile', 'My Profile', () => {
    const w = myW(), role = E.role, h = E.hello(), perm = window.Notification ? Notification.permission : 'unsupported';
    const slips = w ? (E.D.salarySlips || []).filter(s => s.workerId === w.id && s.status === 'Paid') : [];
    const net = slips.reduce((a, s) => a + (s.net || 0), 0), best = slips.slice().sort((a, b) => b.net - a.net)[0];
    const need = w ? [['Phone', w.phone], ['WhatsApp', w.whatsapp], ['NIC / Tax ID', w.taxId], ['EPF number', w.epfNo], ['Bank', w.bank], ['Account number', w.account], ['Address', w.address], ['Email', w.email]] : [];
    const done = need.filter(x => x[1]).length, pc = need.length ? Math.round(done / need.length * 100) : 100;
    const cover = `<div class="pr-cover"><div class="pr-av">${E.avatar(96, 'big')}<button class="pr-cam" data-a="prPick" aria-label="Change photo">📷</button><input type="file" id="pr_file" accept="image/*" hidden></div>
      <div class="pr-id"><small>${E.esc(h.text)} ${h.emoji}</small><h2>${E.esc(E.me.name || E.firstName())}</h2><div>${E.tag(role.toUpperCase(), role === 'admin' ? 'bad' : role === 'editor' ? 'ok' : 'gray')} ${w ? E.tag(w.position || 'Worker', '') : ''} <span class="muted">${E.esc(E.me.email)}</span></div></div>${photo() ? '<button class="btn sm pr-rm" data-a="prPhotoDel">Remove photo</button>' : ''}</div>`;
    const workerCard = w ? `<div class="card"><h3>👷 My work details</h3>${row('Employee ID', E.esc(w.empId))}${row('Position', E.esc(w.position))}${row('Department', E.esc(w.department))}${row('Joined', E.esc(w.joinDate || '') + ' · ' + tenure(w.joinDate))}${row('Status', E.tag(w.status || 'Active', (w.status || 'Active') === 'Active' ? 'ok' : 'gray'))}${row('Basic salary', E.fmt(w.salary))}${row('Fixed allowances', E.fmt(w.allowances))}${row('Overtime rate / hour', w.otRate ? E.fmt(w.otRate) : 'Off')}<p class="muted" style="margin-top:8px">To change these details, ask your supervisor.</p></div>
      <div class="card"><h3>📇 Contact &amp; bank</h3><div style="display:flex;gap:16px;align-items:center;margin-bottom:8px">${ring(pc)}<div class="muted">${pc === 100 ? 'Your profile is complete 🎉' : 'Missing: ' + need.filter(x => !x[1]).map(x => x[0]).join(', ') + '. Ask your supervisor to add them.'}</div></div>${row('Phone', E.esc(w.phone))}${row('WhatsApp', E.esc(w.whatsapp))}${row('NIC / Tax ID', E.esc(w.taxId))}${row('EPF number', E.esc(w.epfNo))}${row('Bank', E.esc(w.bank))}${row('Account', mask(w.account))}${row('Address', E.esc(w.address))}</div>
      <div class="card"><h3>📊 My numbers</h3><div class="kp" style="grid-template-columns:1fr 1fr">${[['Paid slips', slips.length], ['Total take-home', E.fmt(net)], ['Average', slips.length ? E.fmt(net / slips.length) : '—'], ['Best month', best ? E.mlabel(best.month) : '—']].map(x => `<div class="k"><span>${x[0]}</span><div>${x[1]}</div></div>`).join('')}</div></div>`
      : `<div class="card"><h3>🧭 My access</h3>${row('Role', E.tag(role.toUpperCase(), role === 'admin' ? 'bad' : 'ok'))}${row('Active workers', (E.D.workers || []).filter(x => (x.status || 'Active') === 'Active').length)}${row('Paid slips on file', (E.D.salarySlips || []).filter(s => s.status === 'Paid').length)}<p class="muted" style="margin-top:8px">Your role is set by an administrator.</p></div>`;
    const acc = Object.keys(ACC).map(k => `<button class="swatch ${E.prefs.accent === k ? 'on' : ''}" style="--c:${ACC[k][dark() ? 1 : 0]}" data-a="prSet" data-id="accent|${k}" aria-label="${k}"></button>`).join('');
    const prefs = `<div class="card"><h3>🎨 Appearance</h3><div class="pr-l">Theme</div>${seg('theme', [['light', '☀️ Light'], ['dark', '🌙 Dark'], ['auto', '🖥 Auto']], E.prefs.theme || (dark() ? 'dark' : 'light'))}<div class="pr-l">Accent colour</div><div class="swatches">${acc}<button class="swatch def ${E.prefs.accent ? '' : 'on'}" data-a="prSet" data-id="accent|" aria-label="Default">↺</button></div><div class="pr-l">Greeting language</div>${seg('lang', [['en', 'English'], ['si', 'සිංහල'], ['ta', 'தமிழ்']], E.prefs.lang || 'en')}
      ${tog('calm', 'Calm mode', 'Turns off animations. Also saves battery on older phones.')}${tog('nohaptic', 'Silence touch vibration', 'No small buzz when you tap on a phone.')}${tog('nofab', 'Hide the floating AI button', 'You can still open the AI Agent from the menu.')}${tog('nohello', 'Hide the greeting card', 'On the Dashboard.')}${tog('noblur', 'Privacy blur', 'Blur the screen when the app goes to the background, so the app switcher cannot show your pay.', true)}${tog('nofest', 'Festive mode', 'Snow, lights and Christmas greetings from 1 December to 6 January.', true)}</div>`;
    const sec = `<div class="card"><h3>🔐 Account &amp; security</h3><div class="f">Name on your account (chat and activity log)<input id="pr_n" value="${E.esc(E.me.name)}"></div><div class="bar" style="margin-bottom:10px"><button class="btn p sm" data-a="prName">Save name</button></div>
      <div class="f">Name I should greet you with<input id="pr_d" value="${E.esc(E.prefs.dispName || '')}" placeholder="${E.esc(cap((w && w.name) || E.me.name))}"></div><div class="bar" style="margin-bottom:10px"><button class="btn sm" data-a="prDisp">Save greeting name</button></div>
      <div class="bar"><button class="btn" data-a="pwReset">🔑 Send password reset email</button>${perm === 'default' ? '<button class="btn" data-a="askNotify">🔔 Allow notifications</button>' : ''}<button class="btn" data-a="pwaInstall">📲 Install as app</button><button class="btn" data-a="aiFab">🤖 Open AI assistant</button><button class="btn" data-a="hardRefresh">🔄 Get latest version</button></div>
      <p class="muted" style="margin-top:10px">${E.prevLogin ? 'Previous sign-in: ' + E.esc(new Date(E.prevLogin).toLocaleString()) + '. Was that not you? Reset your password.<br>' : ''}${E.idleMinutes && E.idleMinutes() ? 'Auto sign-out after ' + E.idleMinutes() + ' minutes without activity.<br>' : ''}Version ${E.cfg.version}. Settings and photo are kept on this device only.</p><div class="bar"><button class="btn sm d" data-a="prReset">Clear this device's settings</button><button class="btn d" data-a="logout">Sign out</button></div></div>`;
    return cover + `<div class="ai-grid pr-grid">${workerCard}${E.pushCard ? E.pushCard() : ''}${prefs}${sec}</div>`;
  });

  /* ---------- Dashboard greeting banner ---------- */
  const banner = () => {
    const h = E.hello(), n = E.firstName(), w = myW(), cm = E.thisMonth(), d = new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
    let line, q;
    if (!E.can('editor')) {
      const ids = E.visibleIds(), mineOnly = x => ids.has(x.workerId), /* a worker only ever sees THEIR OWN numbers here */
        sl = (E.D.salarySlips || []).filter(s => s.status === 'Paid' && mineOnly(s)).sort((a, b) => b.month.localeCompare(a.month))[0], owed = ['loans', 'advances'].flatMap(c => E.D[c] || []).filter(e => e.status === 'Active' && mineOnly(e)).reduce((a, e) => a + (e.remaining || 0), 0);
      line = `Hi ${E.esc(n)}! ` + (sl ? `Your last take-home was <b>${E.fmt(sl.net)}</b> (${E.mlabel(sl.month)})` + (owed > 0 ? ` and you owe <b>${E.fmt(owed)}</b>.` : '. You owe nothing 🎉') : 'Your first payslip will show up here.');
      q = '<button class="btn" data-nav="slips">📚 My slips</button><button class="btn" data-nav="ledger">📒 My loans</button><button class="btn p" data-a="aiFab">🤖 Ask AI</button>';
    } else {
      const ws = (E.D.workers || []).filter(x => (x.status || 'Active') === 'Active'), miss = ws.filter(x => !(E.D.salarySlips || []).some(s => s.workerId === x.id && s.month === cm && s.status === 'Paid')).length;
      line = `${ws.length} active workers · ` + (miss ? `<b>${miss}</b> still need a ${E.mlabel(cm)} slip.` : `everyone is paid for ${E.mlabel(cm)} ✅`);
      q = '<button class="btn" data-nav="payrun">🏁 Payroll run</button><button class="btn" data-nav="workers">👥 Workers</button><button class="btn p" data-a="aiFab">🤖 Ask AI</button>';
    }
    return `<div class="hello"><div class="hello-av">${E.avatar(54)}</div><div class="hello-t"><small>${E.esc(d)}${E.festLine ? E.festLine() : ''}</small><h2>${E.esc(h.text)}, ${E.esc(n)} <span class="gwave">${h.emoji}</span></h2><p>${line}</p></div><div class="hello-q">${q}</div></div>`;
  };
  const wrap = () => { const d = E.R.dashboard; if (!d || d.helloWrapped) return; d.helloWrapped = true; const f = d.fn; d.fn = p => (E.prefs.nohello ? '' : (() => { try { return banner(); } catch (e) { return ''; } })()) + f(p); };
  wrap(); if (window.addEventListener) window.addEventListener('load', wrap); E.profileWrap = wrap; E.greetingBanner = banner;
})(window.ERP);
