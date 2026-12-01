/* Loans and salary advances (same screen code, two kinds).
   - An entity can be MERGED with the worker's active one (history keeps every portion with its own first-deduction month) or issued SEPARATELY.
   - paid / remaining / paidMonths / status are always recomputed from Paid slips + manual repayments (calc.settle): they cannot drift.
   - Paid slips are never silently rewritten when a history entry is edited.
   - NEW (admin): Edit and Delete an issued loan / advance, with guards. */
(E => {
  const C = () => E.calc;
  const K = {
    loan: { col: 'loans', label: 'Loan', plural: 'Loans', icon: '🤝', cls: 'wr', tag: 'warn', types: ['Personal loan', 'Equipment loan', 'Emergency loan', 'Vehicle loan', 'Other'] },
    advance: { col: 'advances', label: 'Advance', plural: 'Salary advances', icon: '💵', cls: 'pk', tag: 'pink', types: ['Salary advance', 'Festival advance', 'Emergency cash', 'Transport advance', 'Other'] }
  };
  E.nav('Payroll', 'loans', '🤝', 'Loans');
  E.nav('Payroll', 'advances', '💵', 'Salary Advances');
  const F = { loan: { y: '', m: '', s: 'all', q: '' }, advance: { y: '', m: '', s: 'all', q: '' } };
  const rows = k => { const ids = E.visibleIds(); return E.D[K[k].col].filter(x => ids.has(x.workerId)); };
  E.entityList = rows;

  function listPage(k) {
    const T = K[k], f = F[k];
    let a = rows(k);
    if (f.y) a = a.filter(x => (x.startMonth || '').startsWith(f.y));
    if (f.m) a = a.filter(x => (x.startMonth || '').endsWith('-' + f.m));
    if (f.s !== 'all') a = a.filter(x => x.status === f.s);
    if (f.q) a = a.filter(x => E.wname(x.workerId).toLowerCase().includes(f.q.toLowerCase()));
    a.sort((x, y) => (y.startMonth || '').localeCompare(x.startMonth || ''));
    const act = a.filter(x => x.status === 'Active'), ed = E.can('editor'), ad = E.can('admin');
    const pg = E.page(k, a);
    return `<div class="kp">${E.kpi('Issued (listed)', E.fmt(a.reduce((s, x) => s + (x.amount || 0), 0)))}${E.kpi('Recovered', E.fmt(a.reduce((s, x) => s + (x.paid || 0), 0)), '', 'g')}${E.kpi('Still owed', E.fmt(act.reduce((s, x) => s + (x.remaining || 0), 0)), act.length + ' active', 'w')}${E.kpi('Monthly recovery', E.fmt(act.reduce((s, x) => s + (C().dueInstallment(x, E.thisMonth())), 0)), 'this month')}</div>
    <div class="bar"><input data-hook="lf" id="lf_q_${k}" placeholder="🔍 Worker…" value="${E.esc(f.q)}"><select data-hook="lf" id="lf_y_${k}">${E.yearOpts(f.y)}</select><select data-hook="lf" id="lf_m_${k}">${E.monthOpts(f.m)}</select><select data-hook="lf" id="lf_s_${k}">${E.opts([['all', 'All status'], 'Active', 'Completed'], f.s)}</select><span class="gap"></span>${ed ? `<button class="btn p" data-a="issue" data-id="${k}|">➕ Issue ${T.label.toLowerCase()}</button>` : ''}</div>
    ${E.tbl(['Worker', 'Type', ['Total', 'r'], ['Installment', 'r'], ['Paid', 'r'], ['Remaining', 'r'], 'Start', 'Progress', 'Status', ''], pg.rows.map(x => [
      `<a class="lnk" href="#/ledger/${x.workerId}">${E.esc(E.wname(x.workerId))}</a>`, E.tag(x.type, T.tag), E.fmt(x.amount), E.fmt(x.installment), `<span class="ok">${E.fmt(x.paid || 0)}</span>`, `<b class="bad">${E.fmt(x.remaining || 0)}</b>`, E.mlabel(x.startMonth),
      `<div class="prog ${T.cls}"><i style="width:${x.amount ? Math.min(100, (x.paid || 0) / x.amount * 100) : 0}%"></i></div>`, E.statusTag(x.status) + ((x.manualPayments || []).some(p => p.mode === 'writeoff') ? ' ' + E.tag('written off', 'gray') : ''),
      `<button class="btn sm" data-a="entHist" data-id="${k}|${x.id}">History</button>${ed && x.status === 'Active' ? ` <button class="btn sm" data-a="entRepay" data-id="${k}|${x.id}">Repay</button>` : ''}${ed ? ` <button class="btn sm" data-a="entEdit" data-id="${k}|${x.id}">✏</button>` : ''}${ad ? ` <button class="btn sm d" data-a="entDel" data-id="${k}|${x.id}">✕</button>` : ''}`]), 'Nothing issued yet')}${pg.more}`;
  }
  E.route('loans', 'Loans', () => listPage('loan'));
  E.route('advances', 'Salary Advances', () => listPage('advance'));
  E.hooks.push(e => {
    const t = e.target; if (!t.dataset || t.dataset.hook !== 'lf') return;
    const [, key, k] = t.id.split('_'); if (t.tagName === 'INPUT' && e.type === 'change') return;
    F[k][key] = t.value; if (t.tagName === 'INPUT') { clearTimeout(E._lq); E._lq = setTimeout(() => { E.go(); const i = E.$(t.id); if (i) { i.focus(); i.setSelectionRange(99, 99); } }, 250); } else E.go();
  });
  E.A.loanNew = id => E.A.issue('loan|' + id); E.A.advNew = id => E.A.issue('advance|' + id);

  /* ---------- issue ---------- */
  const activeOf = (k, wid) => E.D[K[k].col].filter(x => x.workerId === wid && x.status === 'Active');
  E.A.issue = v => {
    E.need('editor'); const [k, wid] = v.split('|'), T = K[k];
    const ws = E.activeWorkers();
    E.modal('Issue ' + T.label.toLowerCase(), `<div class="g2"><div class="f">Worker *<select id="i_w" data-hook="im">${E.opts(ws.map(w => [w.id, w.name + ' (' + w.empId + ')']), wid, 'Select worker')}</select></div>
      <div class="f">Type *<select id="i_t">${E.opts(T.types, '', 'Select type')}</select></div>
      <div class="f">Amount *<input id="i_a" type="number" step="0.01" inputmode="decimal" data-hook="im"></div><div class="f">Monthly installment *<input id="i_i" type="number" step="0.01" inputmode="decimal" data-hook="im"></div>
      <div class="f">Issue date *<input id="i_d" type="date" value="${E.today()}"></div><div class="f">First deduction month *<input id="i_s" type="month" value="${E.thisMonth()}" data-hook="im"></div></div>
      <div class="f">Reason / notes<textarea id="i_r"></textarea></div><div id="i_mg"></div><div id="i_pv" class="ban g" style="display:none"></div>`,
      `<button class="btn" data-a="close">Cancel</button><button class="btn p" data-a="issueSave" data-id="${k}">Issue ${T.label.toLowerCase()}</button>`, true);
    E.modalCtx = { kind: k }; mergeBlock();
  };
  function mergeBlock() {
    const el = E.$('i_mg'); if (!el || !E.modalCtx) return; const k = E.modalCtx.kind, T = K[k], wid = E.val('i_w');
    const ex = wid ? activeOf(k, wid)[0] : null, ni = E.num('i_i'), am = E.num('i_a'), pv = E.$('i_pv');
    if (am > 0 && ni > am) { pv.style.display = 'block'; pv.className = 'ban r'; pv.textContent = 'The installment is larger than the amount.'; }
    else if (am > 0 && ni > 0) { pv.style.display = 'block'; pv.className = 'ban g'; pv.textContent = `About ${Math.ceil(am / ni)} monthly deductions, finishing around ${E.mlabel(E.addMonth(E.val('i_s') || E.thisMonth(), Math.ceil(am / ni) - 1))}.`; } else pv.style.display = 'none';
    if (!ex) { el.innerHTML = ''; return; }
    const base = ex.installment || 0;
    el.innerHTML = `<div class="ban ${k === 'loan' ? 'w' : 'p'}"><b>${E.esc(E.wname(wid))}</b> already has an active ${T.label.toLowerCase()}: ${E.esc(ex.type)} — remaining <b>${E.fmt(ex.remaining)}</b>, ${E.fmt(base)}/month.</div>
      <div class="f"><label><input type="radio" name="i_how" value="merge" checked data-hook="im"> Merge into the existing ${T.label.toLowerCase()} (one combined balance, full history kept)</label><label><input type="radio" name="i_how" value="separate" data-hook="im"> Keep it as a separate ${T.label.toLowerCase()}</label></div>
      <div id="i_mm" class="f" style="padding:10px;border:1px solid var(--bd);border-radius:10px"><b>Monthly deduction after merging</b>
        ${[['add', `Add together → ${E.fmt(base + ni)} (${E.fmt(base)} + ${E.fmt(ni)})`], ['keep', `Keep ${E.fmt(base)} (takes longer to finish)`], ['replace', `Use the new ${E.fmt(ni)} instead`], ['custom', 'Custom amount:']].map((o, i) => `<label><input type="radio" name="i_mode" value="${o[0]}" ${i === 0 ? 'checked' : ''}> ${o[1]}${o[0] === 'custom' ? ' <input id="i_cu" type="number" step="0.01" style="width:120px;display:inline-block" onclick="document.querySelector(\'[name=i_mode][value=custom]\').checked=true">' : ''}</label>`).join('')}
        <span class="muted">The new portion starts deducting from its own first-deduction month; earlier slips are not affected.</span></div>`;
  }
  E.hooks.push(e => { const t = e.target; if (t && t.dataset && t.dataset.hook === 'im' && (e.type === 'change' || t.type === 'number')) { const keepFocus = t.type === 'number' && e.type === 'input'; if (keepFocus) { const k = E.modalCtx && E.modalCtx.kind; const pv = E.$('i_pv'); if (pv) { const am = E.num('i_a'), ni = E.num('i_i'); if (am > 0 && ni > 0) { pv.style.display = 'block'; pv.className = ni > am ? 'ban r' : 'ban g'; pv.textContent = ni > am ? 'The installment is larger than the amount.' : `About ${Math.ceil(am / ni)} monthly deductions.`; } } return; } mergeBlock(); } });

  E.A.issueSave = k => E.once('issue', async () => {
    E.need('editor'); const T = K[k], wid = E.val('i_w'), amt = E.num('i_a'), inst = E.num('i_i'), sm = E.val('i_s'), type = E.val('i_t');
    if (!wid || !type || !sm || !E.val('i_d')) return E.toast('Fill worker, type, date and first deduction month', 'error');
    if (amt <= 0 || inst <= 0) return E.toast('Amount and installment must be above 0', 'error');
    if (inst > amt) return E.toast('Installment is larger than the amount', 'error');
    const how = (document.querySelector('[name=i_how]:checked') || {}).value || 'separate', mode = (document.querySelector('[name=i_mode]:checked') || {}).value || 'add';
    const hist = { id: E.uid(), date: E.val('i_d'), type, amountAdded: amt, installmentAdded: inst, requestedInstallment: inst, startMonth: sm, reason: E.val('i_r'), addedBy: E.me.email, addedByName: E.who() };
    const ex = activeOf(k, wid)[0], w = E.worker(wid);
    if (ex && how === 'merge') {
      const cu = E.num('i_cu'); if (mode === 'custom' && cu <= 0) return E.toast('Enter the custom installment', 'error');
      await E.tx(async tx => {
        const ref = E.ref(T.col, ex.id), s = await tx.get(ref); if (!s.exists) throw new Error('The ' + T.label.toLowerCase() + ' no longer exists');
        const e = Object.assign({ id: s.id }, s.data()), h = (e.history || []).slice();
        if (!h.length) h.push({ id: E.uid(), date: e.issueDate || e.createdAt || E.today(), type: (e.type || T.label).split(' + ')[0], amountAdded: e.amount, installmentAdded: e.installment, startMonth: e.startMonth, reason: e.reason || 'Initial (before history tracking)', addedBy: e.createdByEmail || 'system', addedByName: e.createdBy || 'System', migrated: true });
        hist.installmentAdded = C().installmentDelta(e.installment || 0, inst, mode, cu);
        h.push(hist);
        const amount = C().r2((e.amount || 0) + amt), installment = Math.max(0, C().r2((e.installment || 0) + hist.installmentAdded));
        const upd = { amount, installment, remaining: C().r2((e.remaining || 0) + amt), type: e.type.includes(type) ? e.type : e.type + ' + ' + type, history: h, status: 'Active' };
        tx.set(ref, E.clean(E.stamp(upd, false)), { merge: true });
      });
      E.log('Merged ' + k, k, `${w.name}: +${E.fmt(amt)} ${type} merged (from ${sm})`, wid);
      E.toast(T.label + ' merged', 'success');
    } else {
      await E.save(T.col, { workerId: wid, type, amount: amt, installment: inst, paid: 0, remaining: amt, issueDate: E.val('i_d'), startMonth: sm, reason: E.val('i_r'), status: 'Active', paidMonths: [], manualPayments: [], history: [hist] });
      E.log('Issued ' + k, k, `${w.name}: ${E.fmt(amt)} (${type}), ${E.fmt(inst)}/month from ${sm}`, wid);
      E.toast(T.label + ' issued', 'success');
    }
    E.closeM();
  });

  /* ---------- history + recompute ---------- */
  const find = (k, id) => E.D[K[k].col].find(x => x.id === id);

  E.A.entHist = v => {
    const [k, id] = v.split('|'), T = K[k], x = find(k, id); if (!x) return;
    const st = C().settle(x, E.D.salarySlips, k);
    const hist = (x.history || []).slice().sort((a, b) => (a.startMonth || '').localeCompare(b.startMonth || ''));
    const slips = E.D.salarySlips.filter(s => s.status === 'Paid' && (s[T.id === 'loanId' ? 'loansDeducted' : 'advancesDeducted'] || []).some(y => y[T.id] === id));
    const mp = (x.manualPayments || []);
    E.modal(`${T.label} history — ${E.esc(E.wname(x.workerId))}`, `
      <div class="kp"><div class="k"><small>Total</small><div>${E.fmt(x.amount)}</div></div><div class="k g"><small>Paid + cash</small><div>${E.fmt(st.paid)}</div></div><div class="k r"><small>Remaining</small><div>${E.fmt(st.remaining)}</div></div><div class="k w"><small>Written off</small><div>${E.fmt(st.writtenOff)}</div></div></div>
      <h3 style="margin:14px 0 8px">Portions (each keeps its own first-deduction month)</h3>
      ${E.tbl(['Added', 'Type', ['Amount', 'r'], ['Installment change', 'r'], 'Starts', 'By'], hist.map(h => [h.date || '', E.esc(h.type || x.type), E.fmt(h.amountAdded), (h.installmentAdded > 0 ? '+' : '') + E.fmt(h.installmentAdded), E.mlabel(h.startMonth), E.esc(h.addedByName || h.addedBy || '')]), 'No history')}
      <h3 style="margin:14px 0 8px">Deducted on paid slips</h3>
      ${E.tbl(['Month', 'Slip', ['Amount', 'r']], slips.map(s => { const d = (s[T.id === 'loanId' ? 'loansDeducted' : 'advancesDeducted'] || []).find(y => y[T.id] === id) || {}; return [E.mlabel(s.month), E.esc(s.slipNo || ''), E.fmt(d.amount || 0)]; }), 'No paid slips yet')}
      <h3 style="margin:14px 0 8px">Manual repayments / write-offs</h3>
      ${E.tbl(['Date', 'Mode', ['Amount', 'r'], 'Note'], mp.map(p => [p.date || '', E.esc(p.mode || 'cash'), E.fmt(p.amount), E.esc(p.note || '')]), 'None')}
      `, `<button class="btn" data-a="close">Close</button>`);
  };
  E.A.entRepay = v => {
    const [k, id] = v.split('|'), T = K[k], x = find(k, id); if (!x) return;
    const st = C().settle(x, E.D.salarySlips, k);
    E.modal('Repay / write off — ' + E.esc(E.wname(x.workerId)), `
      <div class="f">Mode<select id="r_m"><option value="cash">Cash repayment</option><option value="writeoff">Write-off (close without cash)</option></select></div>
      <div class="f">Amount (remaining ${E.fmt(st.remaining)})<input id="r_a" type="number" step="0.01" value="${st.remaining}"></div>
      <div class="f">Date<input id="r_d" type="date" value="${E.today()}"></div>
      <div class="f">Note<input id="r_n"></div>`,
      `<button class="btn" data-a="close">Cancel</button><button class="btn ok" data-a="entRepaySave" data-id="${v}">Save</button>`);
  };
  E.A.entRepaySave = v => E.once('repay', async () => {
    const [k, id] = v.split('|'), T = K[k], x = find(k, id); if (!x) return;
    const mode = E.val('r_m'), amt = E.num('r_a'), date = E.val('r_d') || E.today(), note = E.val('r_n');
    const st = C().settle(x, E.D.salarySlips, k);
    if (amt <= 0) return E.toast('Amount must be above 0', 'error');
    if (mode === 'cash' && amt > st.remaining) return E.toast('Cash repayment cannot exceed remaining', 'error');
    const mp = (x.manualPayments || []).concat([{ id: E.uid(), date, amount: mode === 'writeoff' ? st.remaining : amt, mode, note, by: E.me.email }]);
    const ns = C().settle(Object.assign({}, x, { manualPayments: mp }), E.D.salarySlips, k);
    await E.save(T.col, { id, manualPayments: mp, paid: ns.paid, remaining: ns.remaining, writtenOff: ns.writtenOff, status: mode === 'writeoff' ? 'Completed' : (ns.remaining <= 0 ? 'Completed' : 'Active') }, 'editor');
    E.log('Repay ' + k, k, `${E.wname(x.workerId)}: ${E.fmt(amt)} (${mode})`, x.workerId);
    E.closeM(); E.toast('Saved', 'success');
  });

  /* ---------- NEW: Edit an existing loan / advance ---------- */
  E.A.entEdit = v => {
    E.need('editor');
    const [k, id] = v.split('|'), T = K[k], x = find(k, id); if (!x) return;
    const st = C().settle(x, E.D.salarySlips, k);
    const used = C().r2(st.paid + st.writtenOff);
    E.modal(`Edit ${T.label.toLowerCase()} — ${E.esc(E.wname(x.workerId))}`, `
      ${used > 0 ? `<div class="ban w">⚠ This ${T.label.toLowerCase()} already has <b>${E.fmt(used)}</b> paid / written off. The amount cannot go below that. The remaining balance is rebuilt from the real paid slips, not from the stored field.</div>` : ''}
      <div class="g2">
        <div class="f">Worker<input value="${E.esc(E.wname(x.workerId))}" disabled></div>
        <div class="f">Type *<select id="e_t">${E.opts(T.types, x.type, 'Select type')}</select></div>
        <div class="f">Amount *<input id="e_a" type="number" step="0.01" value="${x.amount || 0}"></div>
        <div class="f">Monthly installment *<input id="e_i" type="number" step="0.01" value="${x.installment || 0}"></div>
        <div class="f">First deduction month *<input id="e_s" type="month" value="${x.startMonth || E.thisMonth()}"></div>
        <div class="f">Issue date<input id="e_d" type="date" value="${x.issueDate || E.today()}"></div>
      </div>
      <div class="f">Reason / notes<textarea id="e_r">${E.esc(x.reason || '')}</textarea></div>
      <div id="e_pv" class="ban g" style="display:none"></div>`,
      `<button class="btn" data-a="close">Cancel</button><button class="btn p" data-a="entEditSave" data-id="${v}">Save changes</button>`);
    const pv = E.$('e_pv');
    const upd = () => { const am = E.num('e_a'), ni = E.num('e_i'); if (am > 0 && ni > 0) { pv.style.display = 'block'; pv.className = ni > am ? 'ban r' : 'ban g'; pv.textContent = ni > am ? 'The installment is larger than the amount.' : `About ${Math.ceil(am / ni)} monthly deductions remaining.`; } };
    E.$('e_a').addEventListener('input', upd); E.$('e_i').addEventListener('input', upd); upd();
  };
  E.A.entEditSave = v => E.once('editsave', async () => {
    E.need('editor');
    const [k, id] = v.split('|'), T = K[k], x = find(k, id); if (!x) return;
    const type = E.val('e_t'), amt = E.num('e_a'), inst = E.num('e_i'), sm = E.val('e_s'), date = E.val('e_d'), reason = E.val('e_r');
    if (!type) return E.toast('Choose a type', 'error');
    if (amt <= 0) return E.toast('Amount must be above 0', 'error');
    if (inst <= 0) return E.toast('Installment must be above 0', 'error');
    if (inst > amt) return E.toast('Installment is larger than the amount', 'error');
    if (!sm) return E.toast('Pick the first deduction month', 'error');
    const st = C().settle(x, E.D.salarySlips, k), used = C().r2(st.paid + st.writtenOff);
    if (amt < used) return E.toast(`Amount cannot be below what is already paid (${E.fmt(used)})`, 'error');
    /* recompute remaining from real slips + manual payments. Never trust the stored field. */
    const remaining = C().r2(Math.max(0, amt - used));
    /* installment change is recorded as a history entry with its own start month, so per-portion rules still hold */
    const baseInst = x.installment || 0;
    const delta = C().r2(inst - baseInst);
    const h = (x.history || []).slice();
    if (delta !== 0 || sm !== (x.startMonth || '')) h.push({ id: E.uid(), date: E.today(), type, amountAdded: 0, installmentAdded: delta, requestedInstallment: inst, startMonth: sm, reason: reason || 'Admin edit', addedBy: E.me.email, addedByName: E.who(), edited: true });
    const patch = {
      type, amount: amt, installment: inst, startMonth: sm, reason,
      paid: st.paid, remaining, writtenOff: st.writtenOff,
      status: remaining <= 0 ? 'Completed' : 'Active',
      history: h
    };
    await E.save(T.col, Object.assign({ id }, patch), 'editor');
    E.log('Edited ' + k, k, `${E.wname(x.workerId)}: ${E.fmt(baseInst)}→${E.fmt(inst)} / ${E.fmt(x.amount || 0)}→${E.fmt(amt)}`, x.workerId);
    E.closeM(); E.toast('Saved', 'success');
  });

  /* ---------- NEW: Delete a loan / advance (admin) ---------- */
  E.A.entDel = v => {
    E.need('admin');
    const [k, id] = v.split('|'), T = K[k], x = find(k, id); if (!x) return;
    const st = C().settle(x, E.D.salarySlips, k);
    if (st.paid > 0 || st.writtenOff > 0) {
      return E.alert(`Cannot delete: <b>${E.fmt(st.paid)}</b> paid and <b>${E.fmt(st.writtenOff)}</b> written off.<br><br>Reverse the paid slips first, or use <b>Repay → Write-off</b> to close it.`, 'Delete blocked');
    }
    const refSlip = E.D.salarySlips.find(s => (s[K[k].id === 'loanId' ? 'loansDeducted' : 'advancesDeducted'] || []).some(y => y[K[k].id] === id));
    if (refSlip) return E.alert(`A slip (<b>#${E.esc(refSlip.slipNo)}</b>, ${E.esc(refSlip.status)}) references this ${T.label.toLowerCase()}. Reverse or delete that slip first.`, 'Delete blocked');
    E.confirm(`Delete this ${T.label.toLowerCase()} of ${E.fmt(x.amount)} for ${E.esc(E.wname(x.workerId))}? This cannot be undone.`, async () => {
      try {
        await E.remove(T.col, id, 'admin');
        E.log('Deleted ' + k, k, `${E.wname(x.workerId)}: ${E.fmt(x.amount)} (${x.type})`, x.workerId);
        E.toast('Deleted', 'success');
        E.go();
      } catch (e) { E.toast(E.explain(e), 'error'); }
    });
  };
})(window.ERP);