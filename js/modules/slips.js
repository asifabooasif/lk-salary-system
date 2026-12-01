/* Slip history, edit / reverse / delete, and the "slip is ready" panel after finalising. */
(E => {
  E.nav('Payroll', 'slips', '📚', 'Slip History');
  const f = { m: '', y: '', s: 'all', q: '', sort: 'new' };
  E.route('slips', 'Slip History', () => {
    const ids = E.visibleIds(); let a = E.D.salarySlips.filter(s => ids.has(s.workerId));
    const months = [...new Set(a.map(s => s.month))].sort().reverse();
    if (f.m) a = a.filter(s => s.month === f.m); if (f.y) a = a.filter(s => (s.month || '').startsWith(f.y)); if (f.s !== 'all') a = a.filter(s => s.status === f.s);
    if (f.q) { const q = f.q.toLowerCase(); a = a.filter(s => (E.wname(s.workerId) + ' ' + s.slipNo).toLowerCase().includes(q)); }
    a.sort(f.sort === 'net' ? (x, y) => y.net - x.net : (x, y) => (y.createdTime || y.createdAt || '').localeCompare(x.createdTime || x.createdAt || ''));
    const paid = a.filter(s => s.status === 'Paid'), ed = E.can('editor'), ad = E.can('admin'), pg = E.page('slips', a);
    return `<div class="kp">${E.kpi('Slips listed', a.length)}${E.kpi('Paid', paid.length, '', 'g')}${E.kpi('Net paid', E.fmt(paid.reduce((s, x) => s + x.net, 0)), '', 'g')}${E.kpi('Drafts', a.filter(s => s.status === 'Draft').length, '', 'w')}</div>
    <div class="bar"><input id="sl_q" data-hook="slf" placeholder="🔍 Worker or slip #" value="${E.esc(f.q)}"><select id="sl_m" data-hook="slf">${E.opts(months.map(m => [m, E.mlabel(m)]), f.m, 'All months')}</select><select id="sl_y" data-hook="slf">${E.yearOpts(f.y)}</select><select id="sl_s" data-hook="slf">${E.opts([['all', 'All status'], 'Paid', 'Draft', 'Reversed'], f.s)}</select><select id="sl_o" data-hook="slf">${E.opts([['new', 'Newest'], ['net', 'Highest net']], f.sort)}</select>
      <button class="btn" data-a="slipCsv">⬇ CSV</button></div>
    ${E.tbl(['Slip #', 'Worker', 'Month', ['Basic', 'r'], ['Additions', 'r'], ['Deductions', 'r'], ['Net', 'r'], 'Status', 'Finalised', ''], pg.rows.map(s => [`<b>${E.esc(s.slipNo)}</b>`, `<a class="lnk" href="#/worker/${s.workerId}">${E.esc(E.wname(s.workerId))}</a>`, E.mlabel(s.month), E.fmt(s.basic), `<span class="ok">+${E.fmt(s.totalAdditions)}</span>`, `<span class="bad">-${E.fmt(s.totalDeductions)}</span>`, `<b>${E.fmt(s.net)}</b>`, E.statusTag(s.status), s.finalizedAt ? new Date(s.finalizedAt).toLocaleDateString() : '—',
      `<button class="btn sm" data-a="slipView" data-id="${s.id}">View</button>${ed && s.status !== 'Reversed' ? ` <a class="btn sm" href="#/payslip/${s.id}">Edit</a>` : ''}${ad && s.status === 'Paid' ? ` <button class="btn sm d" data-a="slipRev" data-id="${s.id}">Reverse</button>` : ''}${ad && s.status !== 'Paid' ? ` <button class="btn sm d" data-a="slipDel" data-id="${s.id}">✕</button>` : ''}`]), 'No slips match')}${pg.more}`;
  });
  E.hooks.push(e => {
    const t = e.target; if (!t.dataset || t.dataset.hook !== 'slf') return;
    if (t.tagName === 'INPUT') { if (e.type !== 'input') return; f.q = t.value; clearTimeout(E._sq); E._sq = setTimeout(() => { E.go(); const i = E.$('sl_q'); if (i) { i.focus(); i.setSelectionRange(99, 99); } }, 250); return; }
    f.m = E.$('sl_m').value; f.y = E.$('sl_y').value; f.s = E.$('sl_s').value; f.sort = E.$('sl_o').value; E.go();
  });
  E.A.slipCsv = () => { const ids = E.visibleIds(); E.csv('slips_' + E.today() + '.csv', [['Slip', 'Worker', 'Emp ID', 'Month', 'Basic', 'Additions', 'Deductions', 'Net', 'Status']].concat(E.D.salarySlips.filter(s => ids.has(s.workerId)).map(s => [s.slipNo, E.wname(s.workerId), (E.worker(s.workerId) || {}).empId, s.month, s.basic, s.totalAdditions, s.totalDeductions, s.net, s.status]))); };

  E.A.slipRev = id => {
    const s = E.D.salarySlips.find(x => x.id === id); if (!s) return;
    return E.secure(`Reverse slip #${s.slipNo} of ${E.wname(s.workerId)} (${E.mlabel(s.month)}). Loan and advance balances will be restored.`, async () => {
      await E.slipApply({ id, status: 'Reversed' }); E.log('Reversed pay slip', 'slip', `#${s.slipNo} ${E.wname(s.workerId)} (${s.month}), balances restored`, s.workerId); E.toast('Slip reversed, balances restored', 'success');
    });
  };
  E.A.slipDel = id => {
    const s = E.D.salarySlips.find(x => x.id === id); if (!s || !confirm(`Delete ${s.status} slip #${s.slipNo}?`)) return;
    return E.slipApply({ id, status: 'DELETE' }).then(() => { E.log('Deleted slip', 'slip', `#${s.slipNo} ${E.wname(s.workerId)} (${s.month})`, s.workerId); E.toast('Deleted', 'success'); });
  };

  /* shown after a slip is finalised */
  E.afterSlip = async slip => {
    const w = E.worker(slip.workerId) || {}; E.slipCur = slip;
    E.modal('✅ Slip finalised', `<div style="text-align:center"><div style="font-size:42px">🎉</div><h3>${E.esc(w.name)} · ${E.mlabel(slip.month)}</h3><p class="muted">Slip #${E.esc(slip.slipNo)}</p><div style="font-size:26px;font-weight:700;margin:8px 0">${E.fmt(slip.net)}</div></div><div class="bar" style="justify-content:center"><button class="btn" data-a="slipOpenPrev" data-id="${slip.id}">👁 View</button><button class="btn p" data-a="slipPrintId" data-id="${slip.id}">🖨 Print / PDF</button>${w.whatsapp ? `<button class="btn wa" data-a="slipWaId" data-id="${slip.id}">WhatsApp</button>` : ''}${w.email ? `<button class="btn" data-a="slipMailId" data-id="${slip.id}">✉ Email</button>` : ''}</div><div id="as_msg" class="muted" style="text-align:center"></div>`, '<button class="btn" data-a="close">Done</button>');
    const es = E.D.emailSettings || {};
    if (es.autoSend !== false && es.emailjsServiceId && es.emailjsTemplateId && w.email && E.sendSlipEmail) { const ok = await E.sendSlipEmail(slip, w, true); const m = E.$('as_msg'); if (m) m.textContent = ok ? '✉ Email sent to ' + w.email : ''; }
  };
  E.A.slipOpenPrev = id => { E.closeM(); E.A.slipView(id); };
  E.A.slipPrintId = id => { const s = E.D.salarySlips.find(x => x.id === id) || E.slipCur; E.printSlip(s); };
})(window.ERP);
