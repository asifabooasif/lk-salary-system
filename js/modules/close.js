/* Month Close: checklist, totals, then lock the month. A locked month cannot get new, edited, reversed or deleted slips, one-off items or attendance. */
(E => {
  E.nav('Payroll', 'close', '🔒', 'Month Close', 'admin');
  let month = E.addMonth(E.thisMonth(), -1);
  E.route('close', 'Month Close', () => {
    const lockedTo = E.setting('lockedUntil'), act = E.activeWorkers().filter(w => !w.joinDate || w.joinDate.slice(0, 7) <= month);
    const sl = E.D.salarySlips.filter(s => s.month === month);
    const paid = sl.filter(s => s.status === 'Paid'), drafts = sl.filter(s => s.status === 'Draft'), neg = paid.filter(s => s.net < 0);
    const miss = act.filter(w => !paid.some(s => s.workerId === w.id));
    const drift = E.healthIssues ? E.healthIssues().filter(i => i.sev === 'bad').length : 0;
    const chk = (ok, t, d) => `<div class="ban ${ok ? 'g' : 'w'}">${ok ? '✅' : '⚠️'} <b>${t}</b>${d ? ' — ' + d : ''}</div>`;
    const sum = k => paid.reduce((s, x) => s + (x[k] || 0), 0);
    const epf = paid.reduce((a, s) => { const r = E.calc.epfEtf(s.earnings, { epfEmp: E.setting('epfEmp'), epfCo: E.setting('epfCo'), etf: E.setting('etf') }); a.b += r.base; a.e += r.emp; a.c += r.co; a.t += r.etf; return a; }, { b: 0, e: 0, c: 0, t: 0 });
    return `<div class="bar"><b>Month</b><input type="month" id="cl_m" data-hook="clm" value="${month}"><span class="gap"></span>${E.tag(lockedTo ? '🔒 Locked up to ' + E.mlabel(lockedTo) : 'Nothing locked', lockedTo ? 'warn' : 'gray')}</div>
    ${chk(!miss.length, 'Every active worker has a paid slip', miss.length ? miss.length + ' missing: ' + miss.slice(0, 6).map(w => E.esc(w.name)).join(', ') + (miss.length > 6 ? '…' : '') : '')}${chk(!drafts.length, 'No draft slips', drafts.length ? drafts.length + ' draft(s)' : '')}${chk(!neg.length, 'No negative net pay')}${chk(!drift, 'Loan and advance balances agree with the slips', drift ? drift + ' problem(s) — see Data Tools → Health check' : '')}
    <div class="kp">${E.kpi('Paid slips', paid.length)}${E.kpi('Gross earnings', E.fmt(sum('basic') + sum('totalAdditions')))}${E.kpi('Deductions', E.fmt(sum('totalDeductions')), '', 'r')}${E.kpi('Net payroll', E.fmt(sum('net')), '', 'g')}${E.kpi('EPF 8% + 12%', E.fmt(epf.e + epf.c), 'on ' + E.fmt(epf.b))}${E.kpi('ETF 3%', E.fmt(epf.t))}</div>
    <div class="bar"><button class="btn p" data-a="clLock" ${E.locked(month) ? 'disabled' : ''}>🔒 Close and lock ${E.mlabel(month)}</button>${lockedTo ? `<button class="btn d" data-a="clUnlock">🔓 Unlock ${E.mlabel(lockedTo)}</button>` : ''}</div>
    <p class="muted">Locking also locks every earlier month. Unlocking re-opens the most recent locked month only. Both need the security code and are written to the activity log.</p>`;
  }, { min: 'admin' });
  E.hooks.push(e => { if (e.target.id === 'cl_m' && e.type === 'change' && e.target.value) { month = e.target.value; E.go(); } });
  E.A.clLock = () => E.secure('Close and lock ' + E.mlabel(month), async () => { await E.setCfg('salarySettings', { lockedUntil: month }); E.log('Month closed', 'system', E.mlabel(month) + ' locked'); E.toast(E.mlabel(month) + ' is now locked', 'success'); });
  E.A.clUnlock = () => { const l = E.setting('lockedUntil'); return E.secure('Unlock ' + E.mlabel(l), async () => { await E.setCfg('salarySettings', { lockedUntil: E.addMonth(l, -1) }); E.log('Month unlocked', 'system', E.mlabel(l) + ' re-opened'); E.toast(E.mlabel(l) + ' re-opened', 'success'); }); };
})(window.ERP);
