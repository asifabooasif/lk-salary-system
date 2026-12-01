/* One neat Reports screen (like the factory's Report Suite): pick a report, filters, table, CSV / PDF / print. */
(E => {
  E.nav('Reports', 'reports', '📊', 'Reports');
  const R = { type: 'payroll', from: '', to: '', dept: '', wid: '' };
  const LIST = [['payroll', 'Payroll register'], ['bank', 'Bank transfer sheet'], ['epf', 'EPF / ETF statement'], ['worker', 'Worker summary'], ['dept', 'Department summary'], ['loan', 'Loans'], ['advance', 'Advances'], ['owed', 'Outstanding balances'], ['add', 'Additions'], ['ded', 'Deductions'], ['status', 'Slip status by worker']];
  const inRange = m => (!R.from || m >= R.from) && (!R.to || m <= R.to);
  function build() {
    const ids = E.visibleIds(), W = E.D.workers.filter(w => ids.has(w.id) && (!R.dept || w.department === R.dept) && (!R.wid || w.id === R.wid)), wi = new Set(W.map(w => w.id));
    const slips = E.D.salarySlips.filter(s => s.status === 'Paid' && wi.has(s.workerId) && inRange(s.month));
    const nm = id => E.wname(id), N = E.fmt;
    const st = { epfEmp: E.setting('epfEmp'), epfCo: E.setting('epfCo'), etf: E.setting('etf') };
    switch (R.type) {
      case 'payroll': return { title: 'Payroll register', cols: ['Slip', 'Month', 'Employee', 'Basic', 'Additions', 'Deductions', 'Net'], num: [3, 4, 5, 6], rows: slips.sort((a, b) => a.month.localeCompare(b.month)).map(s => [s.slipNo, s.month, nm(s.workerId), s.basic, s.totalAdditions, s.totalDeductions, s.net]), totals: [3, 4, 5, 6] };
      case 'bank': return { title: 'Bank transfer sheet', cols: ['Emp ID', 'Name', 'Bank', 'Account', 'Month', 'Net'], num: [5], rows: slips.map(s => { const w = E.worker(s.workerId) || {}; return [w.empId, w.name, w.bank, w.account, s.month, s.net]; }), totals: [5] };
      case 'epf': return { title: 'EPF / ETF statement', cols: ['Emp ID', 'Name', 'EPF no', 'Month', 'EPF wages', 'EPF 8%', 'EPF 12%', 'ETF 3%', 'Total EPF'], num: [4, 5, 6, 7, 8], rows: slips.map(s => { const w = E.worker(s.workerId) || {}, r = E.calc.epfEtf(s.earnings, st); return [w.empId, w.name, w.epfNo, s.month, r.base, r.emp, r.co, r.etf, E.r2(r.emp + r.co)]; }), totals: [4, 5, 6, 7, 8] };
      case 'worker': return { title: 'Worker summary', cols: ['Emp ID', 'Name', 'Position', 'Dept', 'Basic', 'Total paid', 'Loan owed', 'Advance owed'], num: [4, 5, 6, 7], rows: W.map(w => [w.empId, w.name, w.position, w.department, w.salary, E.r2(slips.filter(s => s.workerId === w.id).reduce((a, s) => a + s.net, 0)), E.D.loans.filter(l => l.workerId === w.id && l.status === 'Active').reduce((a, l) => a + l.remaining, 0), E.D.advances.filter(l => l.workerId === w.id && l.status === 'Active').reduce((a, l) => a + l.remaining, 0)]), totals: [4, 5, 6, 7] };
      case 'dept': return { title: 'Department summary', cols: ['Department', 'Workers', 'Basic total', 'Net paid'], num: [1, 2, 3], rows: [...new Set(W.map(w => w.department))].sort().map(d => { const ws = W.filter(w => w.department === d); return [d, ws.length, ws.reduce((a, w) => a + w.salary, 0), E.r2(slips.filter(s => ws.some(w => w.id === s.workerId)).reduce((a, s) => a + s.net, 0))]; }), totals: [1, 2, 3] };
      case 'loan': case 'advance': { const arr = E.D[R.type === 'loan' ? 'loans' : 'advances'].filter(x => wi.has(x.workerId)); return { title: R.type === 'loan' ? 'Loans' : 'Advances', cols: ['Employee', 'Type', 'Total', 'Installment', 'Paid', 'Remaining', 'Start', 'Status'], num: [2, 3, 4, 5], rows: arr.map(x => [nm(x.workerId), x.type, x.amount, x.installment, x.paid || 0, x.remaining || 0, x.startMonth, x.status]), totals: [2, 4, 5] }; }
      case 'owed': { const rows = []; W.forEach(w => { const l = E.D.loans.filter(x => x.workerId === w.id && x.status === 'Active').reduce((a, x) => a + x.remaining, 0), a = E.D.advances.filter(x => x.workerId === w.id && x.status === 'Active').reduce((s, x) => s + x.remaining, 0); if (l || a) rows.push([w.empId, w.name, l, a, E.r2(l + a)]); }); return { title: 'Outstanding balances', cols: ['Emp ID', 'Name', 'Loans', 'Advances', 'Total'], num: [2, 3, 4], rows, totals: [2, 3, 4] }; }
      case 'add': case 'ded': { const arr = E.D[R.type === 'add' ? 'additions' : 'deductions'].filter(x => wi.has(x.workerId) && inRange(x.month)); return { title: R.type === 'add' ? 'Additions' : 'Deductions', cols: ['Date', 'Employee', 'Type', 'Month', 'Amount', 'Source'], num: [4], rows: arr.map(x => [x.date, nm(x.workerId), x.type, x.month, x.amount, x.source === 'pay_slip' ? 'pay slip' : 'manual']), totals: [4] }; }
      case 'status': { const m = R.to || R.from || E.thisMonth(); return { title: 'Slip status — ' + E.mlabel(m), cols: ['Emp ID', 'Name', 'Status', 'Net'], num: [3], rows: E.activeWorkers().filter(w => wi.has(w.id)).map(w => { const s = E.D.salarySlips.find(x => x.workerId === w.id && x.month === m && x.status !== 'Reversed'); return [w.empId, w.name, s ? s.status : 'No slip', s ? s.net : 0]; }), totals: [3] }; }
    }
  }
  const view = rep => {
    const fmtc = (v, i) => rep.num.includes(i) && typeof v === 'number' ? E.fmt(v) : E.esc(v ?? '');
    const tot = rep.totals ? rep.cols.map((c, i) => rep.totals.includes(i) ? rep.rows.reduce((a, r) => a + (Number(r[i]) || 0), 0) : '') : null;
    return E.tbl(rep.cols.map((c, i) => [c, rep.num.includes(i) ? 'r' : '']), rep.rows.map(r => r.map((v, i) => fmtc(v, i))).concat(tot ? [{ a: 'class="tot"', c: tot.map((v, i) => i === 0 ? 'TOTAL' : v === '' ? '' : (rep.cols[i] === 'Workers' ? v : E.fmt(v))) }] : []), 'No data for these filters');
  };
  E.route('reports', 'Reports', () => {
    const rep = build();
    return `<div class="bar" style="overflow-x:auto;flex-wrap:nowrap">${LIST.map(l => `<button class="btn ${R.type === l[0] ? 'p' : ''}" data-a="rpType" data-id="${l[0]}">${l[1]}</button>`).join('')}</div>
    <div class="card"><div class="bar"><label>From <input type="month" id="rp_f" data-hook="rpf" value="${R.from}"></label><label>To <input type="month" id="rp_t" data-hook="rpf" value="${R.to}"></label>
      <select id="rp_d" data-hook="rpf">${E.opts(E.depts(), R.dept, 'All departments')}</select><select id="rp_w" data-hook="rpf">${E.opts(E.visibleWorkers().map(w => [w.id, w.name]), R.wid, 'All workers')}</select><span class="gap"></span>
      <button class="btn" data-a="rpCsv">⬇ CSV</button><button class="btn" data-a="rpPdf">⬇ PDF</button><button class="btn" onclick="window.print()">🖨 Print</button></div>
      <h3>${E.esc(rep.title)} <span class="tag">${rep.rows.length} rows</span></h3>${view(rep)}</div>`;
  });
  E.hooks.push(e => { const t = e.target; if (t.dataset && t.dataset.hook === 'rpf' && e.type === 'change') { R.from = E.$('rp_f').value; R.to = E.$('rp_t').value; R.dept = E.$('rp_d').value; R.wid = E.$('rp_w').value; E.go(true); } });
  E.A.rpType = t => { R.type = t; E.go(true); };
  E.A.rpCsv = () => { const r = build(); E.csv(R.type + '_' + E.today() + '.csv', [r.cols].concat(r.rows)); };
  E.A.rpPdf = () => {
    if (!window.jspdf) return E.toast('PDF library not loaded. Use Print.', 'error'); const r = build(), { jsPDF } = window.jspdf, doc = new jsPDF({ orientation: r.cols.length > 6 ? 'landscape' : 'portrait' });
    doc.setFontSize(15); doc.text((E.D.company.name || 'Lanka Shoe') + ' - ' + r.title, 14, 16); doc.setFontSize(9); doc.text('Generated ' + E.today(), 14, 22);
    doc.autoTable({ startY: 28, head: [r.cols], body: r.rows.map(x => x.map((v, i) => r.num.includes(i) && typeof v === 'number' ? v.toLocaleString('en-US', { minimumFractionDigits: 2 }) : String(v ?? ''))), styles: { fontSize: 8 }, headStyles: { fillColor: [29, 78, 216] } }); doc.save(R.type + '_' + E.today() + '.pdf');
  };
})(window.ERP);
