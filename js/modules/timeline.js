/* Activity log (audit trail): who did what and when. Admin only. Last 500 events are kept live. */
(E => {
  E.nav('System', 'timeline', '🕘', 'Activity Log', 'admin');
  const f = { t: 'all', u: 'all', q: '' };
  E.route('timeline', 'Activity Log', () => {
    let a = E.D.timeline || []; const users = [...new Set(a.map(x => x.userEmail).filter(Boolean))];
    if (f.t !== 'all') a = a.filter(x => x.type === f.t); if (f.u !== 'all') a = a.filter(x => x.userEmail === f.u); if (f.q) a = a.filter(x => ((x.action || '') + (x.details || '')).toLowerCase().includes(f.q.toLowerCase()));
    const pg = E.page('tl', a, 60);
    return `<div class="bar"><input id="tl_q" data-hook="tlf" placeholder="🔍 Search" value="${E.esc(f.q)}"><select id="tl_t" data-hook="tlf">${E.opts([['all', 'All types'], 'slip', 'loan', 'advance', 'worker', 'component', 'addition', 'deduction', 'auth', 'system'], f.t)}</select><select id="tl_u" data-hook="tlf">${E.opts([['all', 'All users']].concat(users), f.u)}</select><button class="btn" data-a="tlCsv">⬇ CSV</button></div>
    ${E.tbl(['When', 'User', 'Type', 'Action', 'Details'], pg.rows.map(x => [x.dateStr ? new Date(x.dateStr).toLocaleString() : '', E.esc(x.userName || x.userEmail || ''), E.tag(x.type || ''), `<b>${E.esc(x.action)}</b>`, E.esc(x.details || '')]), 'No activity')}${pg.more}`;
  }, { min: 'admin' });
  E.hooks.push(e => { const t = e.target; if (!t.dataset || t.dataset.hook !== 'tlf') return; if (t.tagName === 'INPUT') { if (e.type !== 'input') return; f.q = t.value; clearTimeout(E._tq); E._tq = setTimeout(() => { E.go(); const i = E.$('tl_q'); if (i) { i.focus(); i.setSelectionRange(99, 99); } }, 250); return; } f.t = E.$('tl_t').value; f.u = E.$('tl_u').value; E.go(); });
  E.A.tlCsv = () => E.csv('activity_' + E.today() + '.csv', [['When', 'User', 'Type', 'Action', 'Details']].concat((E.D.timeline || []).map(x => [x.dateStr, x.userEmail, x.type, x.action, x.details])));
})(window.ERP);
