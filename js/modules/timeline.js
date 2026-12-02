/* Activity log (audit trail): who did what and when. Admin only. Last 500 events are kept live. */
(E => {
  E.nav('System', 'timeline', '🕘', 'Activity Log', 'admin');
  const f = { t: 'all', u: 'all', q: '', v: 'all' };
  E.route('timeline', 'Activity Log', () => {
    let a = E.D.timeline || []; if (f.v === 'login') a = a.filter(x => x.type === 'auth' && /^Signed/.test(x.action || '')); const users = [...new Set(a.map(x => x.userEmail).filter(Boolean))];
    if (f.t !== 'all') a = a.filter(x => x.type === f.t); if (f.u !== 'all') a = a.filter(x => x.userEmail === f.u); if (f.q) a = a.filter(x => ((x.action || '') + (x.details || '')).toLowerCase().includes(f.q.toLowerCase()));
    const pg = E.page('tl', a, 60);
    const urs = (E.D.users || []).slice().sort((x, y) => String(y.lastLoginAt || '').localeCompare(String(x.lastLoginAt || ''))), cnt = {}; (E.D.timeline || []).filter(x => x.type === 'auth' && x.action === 'Signed in').forEach(x => { cnt[x.userEmail] = (cnt[x.userEmail] || 0) + 1; });
    const people = f.v === 'login' ? `<div class="card"><h3>👥 Everyone who can sign in</h3>${E.tbl(['Person', 'Role', 'Last sign-in', 'Sign-ins logged', 'Access'], urs.map(u => { const em = String(u.email || u.id || '').toLowerCase(); return [`<b>${E.esc(u.name || em)}</b><div class="muted" style="font-size:11px">${E.esc(em)}</div>`, E.tag(String(u.role || '').toUpperCase(), u.role === 'admin' ? 'bad' : u.role === 'editor' ? 'ok' : 'gray'), u.lastLoginAt ? new Date(u.lastLoginAt).toLocaleString() : 'Never', cnt[em] || 0, u.active === false ? E.tag('Suspended', 'bad') : E.tag('Active', 'ok')]; }), 'No users')}</div>` : '';
    return `<div class="bar"><button class="btn ${f.v === 'all' ? 'p' : ''}" data-a="tlView" data-id="all">All activity</button><button class="btn ${f.v === 'login' ? 'p' : ''}" data-a="tlView" data-id="login">🔐 Sign-ins</button></div>${people}<div class="bar"><input id="tl_q" data-hook="tlf" placeholder="🔍 Search" value="${E.esc(f.q)}"><select id="tl_t" data-hook="tlf">${E.opts([['all', 'All types'], 'slip', 'loan', 'advance', 'worker', 'component', 'addition', 'deduction', 'auth', 'system'], f.t)}</select><select id="tl_u" data-hook="tlf">${E.opts([['all', 'All users']].concat(users), f.u)}</select><button class="btn" data-a="tlCsv">⬇ CSV</button></div>
    ${E.tbl(['When', 'User', 'Role', 'Type', 'Action', 'Details'], pg.rows.map(x => [x.dateStr ? new Date(x.dateStr).toLocaleString() : '', E.esc(x.userName || x.userEmail || ''), x.userRole ? E.tag(x.userRole, x.userRole === 'admin' ? 'bad' : x.userRole === 'editor' ? 'ok' : 'gray') : '', E.tag(x.type || ''), `<b>${E.esc(x.action)}</b>`, E.esc(x.details || '')]), 'No activity')}${pg.more}`;
  }, { min: 'admin' });
  E.hooks.push(e => { const t = e.target; if (!t.dataset || t.dataset.hook !== 'tlf') return; if (t.tagName === 'INPUT') { if (e.type !== 'input') return; f.q = t.value; clearTimeout(E._tq); E._tq = setTimeout(() => { E.go(); const i = E.$('tl_q'); if (i) { i.focus(); i.setSelectionRange(99, 99); } }, 250); return; } f.t = E.$('tl_t').value; f.u = E.$('tl_u').value; E.go(); });
  E.A.tlView = v => { f.v = v; E.go(); };
  E.A.tlCsv = () => E.csv('activity_' + E.today() + '.csv', [['When', 'User', 'Role', 'Type', 'Action', 'Details']].concat((E.D.timeline || []).map(x => [x.dateStr, x.userEmail, x.userRole || '', x.type, x.action, x.details])));
})(window.ERP);
