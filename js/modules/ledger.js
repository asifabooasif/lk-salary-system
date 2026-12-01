/* Worker ledger: every loan and advance of a worker with the full story - issued, deducted on which slip, cash repaid - and a projection of when it ends.
   Viewers land here on their own record ("My Loans & Advances"). */
(E => {
  E.nav('People', 'ledger', '📒', 'Loans & Advances Ledger');
  const C = () => E.calc;
  E.route('ledger', 'Loans & Advances Ledger', p => {
    const ws = E.visibleWorkers(); let wid = p || (ws.length === 1 ? ws[0].id : '');
    const picker = ws.length > 1 ? `<div class="bar"><select id="lg_w" data-hook="lgw" style="min-width:240px">${E.opts(ws.map(w => [w.id, w.name + ' (' + w.empId + ')']), wid, 'All workers — summary')}</select></div>` : '';
    if (!wid) {
      const rows = ws.map(w => { const l = E.D.loans.filter(x => x.workerId === w.id && x.status === 'Active'), a = E.D.advances.filter(x => x.workerId === w.id && x.status === 'Active'); return { w, l: l.reduce((s, x) => s + x.remaining, 0), a: a.reduce((s, x) => s + x.remaining, 0) }; }).filter(r => r.l || r.a);
      return picker + `<div class="kp">${E.kpi('Loans owed', E.fmt(rows.reduce((s, r) => s + r.l, 0)), '', 'w')}${E.kpi('Advances owed', E.fmt(rows.reduce((s, r) => s + r.a, 0)), '', 'p')}${E.kpi('Workers with balances', rows.length)}</div>` +
        E.tbl(['Worker', ['Loans owed', 'r'], ['Advances owed', 'r'], ['Total owed', 'r'], ''], rows.sort((a, b) => b.l + b.a - a.l - a.a).map(r => [E.esc(r.w.name), E.fmt(r.l), E.fmt(r.a), `<b>${E.fmt(r.l + r.a)}</b>`, `<a class="btn sm" href="#/ledger/${r.w.id}">Open</a>`]), 'Nobody owes anything 🎉');
    }
    const w = E.worker(wid); if (!w || !ws.some(x => x.id === wid)) return E.empty('Worker not found');
    const ents = [].concat(E.D.loans.filter(x => x.workerId === wid).map(x => ({ k: 'loan', x })), E.D.advances.filter(x => x.workerId === wid).map(x => ({ k: 'advance', x })));
    const ev = [];
    ents.forEach(({ k, x }) => {
      const K = C().KIND[k];
      (x.history && x.history.length ? x.history : [{ date: x.issueDate, amountAdded: x.amount, type: x.type }]).forEach(h => ev.push({ d: h.date || x.issueDate || '', t: `${K.label} issued — ${h.type || x.type}`, plus: h.amountAdded || 0, minus: 0 }));
      E.D.salarySlips.filter(s => s.status === 'Paid').forEach(s => (s[K.arr] || []).filter(y => y[K.id] === x.id).forEach(y => ev.push({ d: (s.finalizedAt || s.month + '-28').slice(0, 10), t: `Deducted on slip #${s.slipNo} (${E.mlabel(s.month)})`, plus: 0, minus: y.amount })));
      (x.manualPayments || []).forEach(p => ev.push({ d: p.date, t: (p.mode === 'writeoff' ? 'Written off' : 'Cash repayment') + (p.note ? ' — ' + p.note : ''), plus: 0, minus: p.amount }));
    });
    ev.sort((a, b) => a.d.localeCompare(b.d)); let bal = 0; ev.forEach(e => { bal += e.plus - e.minus; e.bal = bal; });
    const owed = ents.filter(e => e.x.status === 'Active').reduce((s, e) => s + e.x.remaining, 0);
    return `${picker}<div class="bar"><a class="btn" href="#/worker/${wid}">← ${E.esc(w.name)}</a><span class="gap"></span><button class="btn" data-a="lgCsv" data-id="${wid}">⬇ CSV</button><button class="btn" onclick="window.print()">🖨 Print</button></div>
    <div class="kp">${E.kpi('Total owed now', E.fmt(owed), '', 'r')}${E.kpi('Loans', ents.filter(e => e.k === 'loan').length)}${E.kpi('Advances', ents.filter(e => e.k === 'advance').length)}${E.kpi('Deducted so far', E.fmt(ents.reduce((s, e) => s + (e.x.paid || 0), 0)), '', 'g')}</div>
    ${ents.filter(e => e.x.status === 'Active').map(({ k, x }) => `<div class="card"><b>${k === 'loan' ? '🤝' : '💵'} ${E.esc(x.type)}</b> ${E.statusTag(x.status)}<div class="g3" style="margin:10px 0"><div><span class="muted">Total</span><br><b>${E.fmt(x.amount)}</b></div><div><span class="muted">Remaining</span><br><b class="bad">${E.fmt(x.remaining)}</b></div><div><span class="muted">Monthly</span><br><b>${E.fmt(x.installment)}</b></div></div><div class="prog ${k === 'loan' ? 'wr' : 'pk'}"><i style="width:${x.amount ? Math.min(100, (x.paid || 0) / x.amount * 100) : 0}%"></i></div><p class="muted" style="margin-top:6px">About ${C().monthsLeft(x)} more monthly deduction(s), ending around ${E.mlabel(E.addMonth(E.thisMonth() > (x.startMonth || '') ? E.thisMonth() : x.startMonth, Math.max(0, C().monthsLeft(x) - 1)))}.</p></div>`).join('')}
    <div class="card"><h3>Transactions</h3>${E.tbl(['Date', 'Description', ['Issued +', 'r'], ['Repaid −', 'r'], ['Balance owed', 'r']], ev.map(e => [e.d, E.esc(e.t), e.plus ? E.fmt(e.plus) : '', e.minus ? E.fmt(e.minus) : '', `<b>${E.fmt(e.bal)}</b>`]), 'No transactions')}</div>`;
  });
  E.hooks.push(e => { if (e.target.id === 'lg_w' && e.type === 'change') location.hash = '#/ledger/' + e.target.value; });
  E.A.lgCsv = wid => { const rows = [['Type', 'Loan/Advance', 'Total', 'Paid', 'Remaining', 'Monthly', 'Status']]; E.D.loans.filter(x => x.workerId === wid).forEach(x => rows.push(['Loan', x.type, x.amount, x.paid, x.remaining, x.installment, x.status])); E.D.advances.filter(x => x.workerId === wid).forEach(x => rows.push(['Advance', x.type, x.amount, x.paid, x.remaining, x.installment, x.status])); E.csv('ledger_' + E.wname(wid) + '.csv', rows); };
})(window.ERP);
