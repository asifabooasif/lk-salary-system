(E => {
  E.nav('Overview', 'dashboard', '📈', 'Dashboard');
  const st = { y: String(new Date().getFullYear()), m: '' };
  const charts = {};
  const paidSlips = () => { const ids = E.visibleIds(); return E.D.salarySlips.filter(s => s.status === 'Paid' && ids.has(s.workerId)); };

  E.route('dashboard', 'Dashboard', () => {
    const ids = E.visibleIds(), ws = E.visibleWorkers();
    let sl = paidSlips();
    if (st.y) sl = sl.filter(s => (s.month || '').startsWith(st.y));
    if (st.m) sl = sl.filter(s => (s.month || '').endsWith('-' + st.m));
    const payroll = sl.reduce((a, s) => a + (s.net || 0), 0), adds = sl.reduce((a, s) => a + (s.totalAdditions || 0), 0), deds = sl.reduce((a, s) => a + (s.totalDeductions || 0), 0);
    const loans = E.D.loans.filter(l => ids.has(l.workerId) && l.status === 'Active'), advs = E.D.advances.filter(a => ids.has(a.workerId) && a.status === 'Active');
    const cm = E.thisMonth(), act = ws.filter(w => (w.status || 'Active') === 'Active');
    const slipsNow = E.D.salarySlips.filter(s => s.month === cm && s.status !== 'Reversed' && ids.has(s.workerId));
    const missing = act.filter(w => !slipsNow.some(s => s.workerId === w.id && s.status === 'Paid'));
    const drafts = slipsNow.filter(s => s.status === 'Draft').length;
    const alerts = [];
    if (E.can('admin') && !E.D.salaryComponents.length) alerts.push(`<div class="ban w">⚠️ No salary components are set up, so pay slips will have no EPF / allowances. <a class="lnk" href="#/components">Create the standard Sri Lanka set →</a></div>`);
    if (E.can('editor') && missing.length && new Date().getDate() >= 20) alerts.push(`<div class="ban p">📅 ${missing.length} worker(s) have no paid slip for ${E.mlabel(cm)}. <a class="lnk" href="#/payrun">Open Payroll Run →</a></div>`);
    if (E.can('editor') && drafts) alerts.push(`<div class="ban">📝 ${drafts} draft slip(s) are waiting to be finalised.</div>`);
    const ending = loans.concat(advs).filter(x => x.installment > 0 && Math.ceil((x.remaining || 0) / x.installment) <= 2);
    if (E.can('editor') && ending.length) alerts.push(`<div class="ban g">✅ ${ending.length} loan/advance balance(s) will finish within 2 months.</div>`);
    const viewerMail = new Set((E.D.users || []).filter(u => (u.role || 'viewer') === 'viewer').map(u => (u.email || u.id || '').toLowerCase()));
    /* admin only; sign-ins and anything done by a viewer account are kept off the dashboard (they live in Activity Log) */
    const recent = E.can('admin') ? (E.D.timeline || []).filter(a => a.type !== 'auth' && a.role !== 'viewer' && !viewerMail.has((a.userEmail || '').toLowerCase())).slice(0, 8) : [];
    E.post.push(draw);
    return `${alerts.join('')}
    <div class="bar"><b>Period</b><select data-hook="dash" id="d_y">${E.yearOpts(st.y)}</select><select data-hook="dash" id="d_m">${E.monthOpts(st.m)}</select></div>
    <div class="kp">${E.kpi('Workers', ws.length, act.length + ' active')}${E.kpi('Payroll (net)', E.fmt(payroll), sl.length + ' paid slips', 'g')}${E.kpi('Additions', E.fmt(adds), 'allowances, bonus, OT')}${E.kpi('Deductions', E.fmt(deds), 'incl. loan & advance', 'r')}
    ${E.kpi('Loans owed', E.fmt(loans.reduce((a, l) => a + (l.remaining || 0), 0)), loans.length + ' active', 'w')}${E.kpi('Advances owed', E.fmt(advs.reduce((a, l) => a + (l.remaining || 0), 0)), advs.length + ' active', 'p')}</div>
    <div class="g2"><div class="card"><h3>Monthly net payroll</h3><canvas id="c_pay" height="150"></canvas></div><div class="card"><h3>Workers by department</h3><canvas id="c_dep" height="150"></canvas></div></div>
    ${recent.length ? `<div class="card"><h3>Recent activity</h3>${recent.map(a => `<div style="padding:8px 0;border-bottom:1px solid var(--bd)"><b>${E.esc(a.action)}</b> — ${E.esc(a.details || '')}<div class="muted" style="font-size:11px">${a.dateStr ? new Date(a.dateStr).toLocaleString() : ''} · ${E.esc(a.userName || '')}</div></div>`).join('')}</div>` : ''}
    ${E.can('admin') && !ws.length ? `<div class="card"><h3>Getting started</h3><ol style="padding-left:18px;line-height:2"><li>Settings → Company details and departments</li><li>Salary Components → create the standard set (EPF / ETF)</li><li>Workers → add your workers (or import later)</li><li>Payroll Run → create this month's slips</li></ol></div>` : ''}`;
  });
  function draw() {
    if (typeof Chart === 'undefined') return;
    Object.values(charts).forEach(c => c && c.destroy && c.destroy());
    const sl = paidSlips(), months = [], data = [];
    const y = st.y || String(new Date().getFullYear());
    for (let i = 1; i <= 12; i++) { const m = y + '-' + String(i).padStart(2, '0'); months.push(E.MN[i - 1]); data.push(sl.filter(s => s.month === m).reduce((a, s) => a + (s.net || 0), 0)); }
    const a = E.$('c_pay'); if (a) charts.p = new Chart(a, { type: 'bar', data: { labels: months, datasets: [{ data, backgroundColor: 'rgba(29,78,216,.8)', borderRadius: 6 }] }, options: { plugins: { legend: { display: false } } } });
    const dep = {}; E.visibleWorkers().forEach(w => { dep[w.department || '—'] = (dep[w.department || '—'] || 0) + 1; });
    const b = E.$('c_dep'); if (b) charts.d = new Chart(b, { type: 'doughnut', data: { labels: Object.keys(dep), datasets: [{ data: Object.values(dep), backgroundColor: ['#1d4ed8', '#0891b2', '#059669', '#d97706', '#dc2626', '#7c3aed', '#ec4899', '#64748b'] }] }, options: { plugins: { legend: { position: 'bottom' } } } });
  }
  E.hooks.push(e => { const t = e.target; if (t.dataset && t.dataset.hook === 'dash' && e.type === 'change') { st.y = E.$('d_y').value; st.m = E.$('d_m').value; E.go(); } });
})(window.ERP);
