/* Payroll Run: one screen for the whole month. See every active worker, the net pay that will be posted, warnings, then create drafts or finalise in bulk. */
(E => {
  E.nav('Payroll', 'payrun', '🏁', 'Payroll Run', 'editor');
  let month = E.thisMonth(); const sel = new Set(); let sc = false;
  const live = () => E.activeWorkers().filter(w => !w.joinDate || w.joinDate.slice(0, 7) <= month).map(w => {
    const ex = E.D.salarySlips.find(s => s.workerId === w.id && s.month === month && s.status !== 'Reversed');
    const rows = E.buildRows(w.id, month, ex && ex.status === 'Draft' ? ex : ex && ex.status === 'Paid' ? null : null);
    const d = E.calc.slipFromRows(ex && ex.status === 'Paid' ? [] : rows), net = ex && ex.status === 'Paid' ? ex.net : d.net;
    const warn = []; if (!ex || ex.status !== 'Paid') { if (d.net < 0) warn.push('Negative net'); if (!(w.salary > 0)) warn.push('No basic salary'); }
    return { w, ex, rows, d, net, warn, ded: ex && ex.status === 'Paid' ? ex.totalDeductions : d.totalDeductions };
  });
  E.route('payrun', 'Payroll Run', () => {
    const L = live(), todo = L.filter(x => !x.ex || x.ex.status !== 'Paid'), paid = L.filter(x => x.ex && x.ex.status === 'Paid');
    if (!sc) { todo.forEach(x => sel.add(x.w.id)); sc = true; }
    const lock = E.locked(month);
    return `<div class="bar"><b>Month</b><input type="month" id="pr_m" data-hook="prm" value="${month}"><span class="gap"></span>
      <button class="btn" data-a="prAll">Select all pending</button><button class="btn" data-a="prDraft" ${lock ? 'disabled' : ''}>💾 Save drafts</button><button class="btn ok" data-a="prPost" ${lock ? 'disabled' : ''}>✅ Finalise selected</button><button class="btn" data-a="prBank">🏦 Bank file</button></div>
    ${lock ? `<div class="ban r">🔒 ${E.mlabel(month)} is closed.</div>` : ''}
    <div class="kp">${E.kpi('Workers', L.length)}${E.kpi('Finalised', paid.length, E.fmt(paid.reduce((a, x) => a + x.net, 0)), 'g')}${E.kpi('Pending', todo.length, E.fmt(todo.reduce((a, x) => a + x.net, 0)), 'w')}${E.kpi('Selected', sel.size)}</div>
    ${E.tbl(['', 'Worker', 'Dept', ['Deductions', 'r'], ['Net', 'r'], 'Slip', 'Notes'], L.map(x => [x.ex && x.ex.status === 'Paid' ? '✓' : `<input type="checkbox" data-hook="prs" data-id="${x.w.id}" ${sel.has(x.w.id) ? 'checked' : ''}>`, `<a class="lnk" href="#/payslip/new~${x.w.id}">${E.esc(x.w.name)}</a> <span class="muted">${E.esc(x.w.empId)}</span>`, E.esc(x.w.department), E.fmt(x.ded), `<b>${E.fmt(x.net)}</b>`, x.ex ? E.statusTag(x.ex.status) + ' #' + E.esc(x.ex.slipNo) : E.tag('none', 'gray'), x.warn.map(t => E.tag(t, 'bad')).join(' ')]), 'No active workers')}
    <p class="muted">Amounts use each worker's defaults (salary, components, loan / advance installments, one-off additions, attendance). Open a worker to change any line before finalising.</p>`;
  }, { live: false, min: 'editor' });
  E.hooks.push(e => {
    const t = e.target; if (!t.dataset) return;
    if (t.dataset.hook === 'prm' && e.type === 'change') { month = t.value || E.thisMonth(); sel.clear(); sc = false; E.go(); }
    if (t.dataset.hook === 'prs') { t.checked ? sel.add(t.dataset.id) : sel.delete(t.dataset.id); }
  });
  E.A.prAll = () => { live().filter(x => !x.ex || x.ex.status !== 'Paid').forEach(x => sel.add(x.w.id)); E.go(true); };
  const batch = status => E.once('prun', async () => {
    const L = live().filter(x => sel.has(x.w.id) && (!x.ex || x.ex.status !== 'Paid'));
    if (!L.length) return E.toast('Nothing selected', 'error');
    if (status === 'Paid') { const bad = L.filter(x => x.warn.length); if (bad.length && !confirm(bad.length + ' selected worker(s) have warnings and will be skipped if they fail. Continue?')) return; if (!confirm(`Finalise ${L.length} slip(s) for ${E.mlabel(month)}?\nTotal net: ${E.fmt(L.reduce((a, x) => a + x.net, 0))}`)) return; }
    let ok = 0; const errs = [];
    for (let i = 0; i < L.length; i++) { const x = L[i]; E.toast(`Processing ${i + 1} of ${L.length}…`); try { await E.postSlip(x.w.id, month, '', x.rows, status, x.ex ? x.ex.id : undefined); ok++; } catch (err) { errs.push(x.w.name + ': ' + E.explain(err)); } }
    E.modal('Payroll run result', `<div class="ban ${errs.length ? 'w' : 'g'}">${ok} slip(s) ${status === 'Paid' ? 'finalised' : 'saved as drafts'}${errs.length ? ', ' + errs.length + ' failed' : ''}.</div>${errs.map(m => `<div class="ban r">${E.esc(m)}</div>`).join('')}`, '<button class="btn p" data-a="close">OK</button>');
    sc = false; E.go();
  });
  E.A.prDraft = () => batch('Draft'); E.A.prPost = () => batch('Paid');
  E.A.prBank = () => {
    const rows = E.D.salarySlips.filter(s => s.month === month && s.status === 'Paid').map(s => { const w = E.worker(s.workerId) || {}; return [w.empId, w.name, w.bank, w.account, s.net, s.slipNo]; });
    if (!rows.length) return E.toast('No finalised slips for this month', 'error');
    E.csv(`bank_transfer_${month}.csv`, [['Emp ID', 'Name', 'Bank', 'Account', 'Net amount', 'Slip']].concat(rows));
  };
})(window.ERP);
