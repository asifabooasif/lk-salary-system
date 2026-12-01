/* Loans and salary advances (same screen code, two kinds).
   - An entity can be MERGED with the worker's active one (history keeps every portion with its own first-deduction month) or issued SEPARATELY.
   - paid / remaining / paidMonths / status are always recomputed from Paid slips + manual repayments (calc.settle): they cannot drift.
   - Paid slips are never silently rewritten when a history entry is edited.
   - Every edit / delete of a portion or a repayment goes through mutate(): re-read inside a transaction, rebuilt by calc.rebuild, refused by calc.validate when the numbers would be wrong. */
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
      `<button class="btn sm" data-a="entHist" data-id="${k}|${x.id}">${ad ? '✎ Edit' : 'History'}</button>${ed && x.status === 'Active' ? ` <button class="btn sm" data-a="entRepay" data-id="${k}|${x.id}">Repay</button>` : ''}${ad ? ` <button class="btn sm d" data-a="entDel" data-id="${k}|${x.id}">✕</button>` : ''}`]), 'Nothing issued yet')}${pg.more}`;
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
  E.hooks.push(e => { const t = e.target; if (t && t.dataset && t.dataset.hook === 'im' && (e.type === 'change' || t.type === 'number')) { const keepFocus = t.type === 'number' && e.type === 'input'; if (keepFocus) { /* just refresh preview text */ const k = E.modalCtx && E.modalCtx.kind; const pv = E.$('i_pv'); if (pv) { const am = E.num('i_a'), ni = E.num('i_i'); if (am > 0 && ni > 0) { pv.style.display = 'block'; pv.className = ni > am ? 'ban r' : 'ban g'; pv.textContent = ni > am ? 'The installment is larger than the amount.' : `About ${Math.ceil(am / ni)} monthly deductions.`; } } return; } mergeBlock(); } });

  E.A.issueSave = k => E.once('issue', async () => {
    E.need('editor'); const T = K[k], wid = E.val('i_w'), amt = E.num('i_a'), inst = E.num('i_i'), sm = E.val('i_s'), type = E.val('i_t');
    if (!wid || !type || !sm || !E.val('i_d')) return E.toast('Fill worker, type, date and first deduction month', 'error');
    if (amt <= 0 || inst <= 0) return E.toast('Amount and installment must be above 0', 'error');
    if (inst > amt) return E.toast('Installment is larger than the amount', 'error');
    if (E.locked(sm) && false) return;
    const how = (document.querySelector('[name=i_how]:checked') || {}).value || 'separate', mode = (document.querySelector('[name=i_mode]:checked') || {}).value || 'add';
    const hist = { id: E.uid(), date: E.val('i_d'), type, amountAdded: amt, installmentAdded: inst, requestedInstallment: inst, startMonth: sm, reason: E.val('i_r'), addedBy: E.me.email, addedByName: E.who() };
    const ex = activeOf(k, wid)[0], w = E.worker(wid);
    if (ex && how === 'merge') {
      const cu = E.num('i_cu'); if (mode === 'custom' && cu <= 0) return E.toast('Enter the custom installment', 'error');
      await E.tx(async tx => {
        const ref = E.ref(T.col, ex.id), s = await tx.get(ref); if (!s.exists) throw new Error('The ' + T.label.toLowerCase() + ' no longer exists');
        const e = Object.assign({ id: s.id }, s.data()), dr = C().drift(e); if (dr) throw new Error(driftMsg(dr));
        const h = C().ensureHistory(e).slice();
        hist.installmentAdded = C().installmentDelta(e.installment || 0, inst, mode, cu);
        h.push(hist);
        const v = C().validate(e, h, e.manualPayments || [], E.D.salarySlips, k, fm);
        if (v.errors.length) throw new Error(v.errors[0]);
        tx.set(ref, E.clean(E.stamp(Object.assign({}, v.next), false)), { merge: true });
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

  /* ---------- manage: portions, repayments, slips of one entry ---------- */
  const find = (k, id) => E.D[K[k].col].find(x => x.id === id);
  const fm = n => E.fmt(n), what = k => K[k].label.toLowerCase();
  const driftMsg = d => `The stored totals (${fm(d.storedAmount)}, ${fm(d.storedInstallment)}/month) do not match its portions (${fm(d.histAmount)}, ${fm(d.histInstallment)}/month). Open it, press "Fix totals", then try again.`;

  /* The ONE way an entry is changed. Re-reads it inside a transaction, lets change() propose new portions / repayments,
     rebuilds amount, installment, paid, remaining, status from them and the Paid slips, and refuses anything calc.validate rejects. */
  async function mutate(k, id, change, opt) {
    const T = K[k]; let out = null;
    await E.tx(async tx => {
      const ref = E.ref(T.col, id), s = await tx.get(ref); if (!s.exists) throw new Error('This ' + what(k) + ' no longer exists');
      const e = Object.assign({ id: s.id }, s.data()), d = C().drift(e);
      if (d && !(opt && opt.fix)) throw new Error(driftMsg(d));
      const ch = change(e, C().ensureHistory(e), (e.manualPayments || []).slice());
      const v = C().validate(e, ch.hist, ch.manual, E.D.salarySlips, k, fm);
      if (v.errors.length) throw new Error(v.errors[0]);
      tx.set(ref, E.clean(E.stamp(Object.assign({}, v.next), false)), { merge: true });
      out = { before: e, next: v.next, warnings: v.warnings };
    });
    return out;
  }
  /* same maths, nothing written: used for the live preview and to refuse a bad change BEFORE asking for the security code */
  const trial = (k, e, change) => { const r = change(e, C().ensureHistory(e), (e.manualPayments || []).slice()); return C().validate(e, r.hist, r.manual, E.D.salarySlips, k, fm); };
  /* patch(h) returns the new portion, or null to delete it */
  const portionChange = (hid, patch) => (e, h0, manual) => ({ hist: h0.map(h => h.id === hid ? patch(h) : h).filter(Boolean), manual });
  const paymentChange = (pid, patch) => (e, h0, manual) => ({ hist: h0, manual: manual.map(p => p.id === pid ? patch(p) : p).filter(Boolean) });
  const merged = r => Object.assign({}, r.before, r.next);
  const driftBlock = (k, e) => { const d = C().drift(e); if (d) { E.toast(driftMsg(d), 'error'); return true; } return false; };
  const done = (k, e0, r, label, action) => {
    E.log(action, k, `${E.wname(e0.workerId)}: ${label} — total ${fm(r.before.amount)} → ${fm(r.next.amount)}, monthly ${fm(r.before.installment)} → ${fm(r.next.installment)}, remaining ${fm(r.before.remaining)} → ${fm(r.next.remaining)}`, e0.workerId);
    E.toast('Saved and recalculated' + (r.warnings.length ? ' — ' + r.warnings[0] : ''), r.warnings.length ? 'error' : 'success'); entHistView(k, merged(r));
  };

  function entHistView(k, e) {
    E.modalCtx = null;
    const ad = E.can('admin'), K2 = C().KIND[k], h = C().ensureHistory(e), legacy = !(e.history || []).length, dr = C().drift(e), id = e.id;
    E.modal(`${K[k].label} — ${E.wname(e.workerId)}`, `<div class="kp">${E.kpi('Total', fm(e.amount))}${E.kpi('Paid', fm(e.paid || 0), '', 'g')}${E.kpi('Remaining', fm(e.remaining || 0), '', 'r')}${E.kpi('Monthly', fm(e.installment))}</div>
      ${dr ? `<div class="ban r">${E.esc(driftMsg(dr).replace(' Open it, press "Fix totals", then try again.', ''))}${ad ? ` <button class="btn sm p" data-a="entFix" data-id="${k}|${id}">Fix totals</button>` : ''}</div>` : ''}
      <div class="ban">Issued ${E.esc(e.issueDate || '—')}${e.reason ? ' · ' + E.esc(e.reason) : ''}${ad ? ` <button class="btn sm" data-a="entEdit" data-id="${k}|${id}">Edit date / note</button>` : ''}</div>
      <h4 style="margin:6px 0">Portions</h4>${E.tbl(['Date', 'Type', ['Amount', 'r'], ['Installment change', 'r'], 'First deduction', 'By', ''], h.map(x => [E.esc(x.date || ''), E.esc(x.type || ''), `<b class="ok">${fm(x.amountAdded)}</b>`, `${x.installmentAdded >= 0 ? '+' : ''}${fm(x.installmentAdded)}`, E.mlabel(x.startMonth || e.startMonth), E.esc(x.addedByName || ''), ad ? `<button class="btn sm" data-a="hEdit" data-id="${k}|${id}|${x.id}">Edit</button>${h.length > 1 ? ` <button class="btn sm d" data-a="hDel" data-id="${k}|${id}|${x.id}">✕</button>` : ''}` : '']), 'No portions')}
      ${legacy ? '<div class="muted">Older record: saving an edit turns it into one portion with the same numbers, then applies your change.</div>' : ''}
      <h4 style="margin:14px 0 6px">Repayments outside pay slips</h4>${E.tbl(['Date', 'Kind', ['Amount', 'r'], 'Note', ''], (e.manualPayments || []).map(p => [E.esc(p.date || ''), p.mode === 'writeoff' ? E.tag('Written off', 'gray') : E.tag('Cash received', 'ok'), fm(p.amount), E.esc(p.note || ''), ad && p.id ? `<button class="btn sm" data-a="mpEdit" data-id="${k}|${id}|${p.id}">Edit</button> <button class="btn sm d" data-a="mpDel" data-id="${k}|${id}|${p.id}">✕</button>` : '']), 'None')}
      <h4 style="margin:14px 0 6px">Deducted through pay slips</h4>${E.tbl(['Month', 'Slip', ['Amount', 'r']], E.D.salarySlips.filter(s => s.status === 'Paid').flatMap(s => (s[K2.arr] || []).filter(x => x[K2.id] === id).map(x => [E.mlabel(s.month), E.esc(s.slipNo), fm(x.amount)])), 'No deductions yet')}
      <div class="ban">Every change recalculates total, monthly installment, paid and remaining from the portions, repayments and the real Paid slips, and is refused if the numbers would not add up. Paid slips are never changed; to change a deduction, reverse that slip.</div>`,
      '<button class="btn" data-a="close">Close</button>', true);
  }
  E.A.entHist = v => { const [k, id] = v.split('|'), e = find(k, id); if (e) entHistView(k, e); };

  /* ----- fix stored totals that disagree with the portions ----- */
  E.A.entFix = v => {
    E.need('admin'); const [k, id] = v.split('|'), e = find(k, id); if (!e) return;
    return E.secure(`Make the stored totals of the ${what(k)} of ${E.wname(e.workerId)} equal the sum of its portions`, async () => {
      const r = await mutate(k, id, (x, h0, manual) => ({ hist: h0, manual }), { fix: true }); done(k, e, r, 'totals fixed', 'Fixed ' + k + ' totals');
    });
  };

  /* ----- issue date / note ----- */
  E.A.entEdit = v => {
    E.need('admin'); const [k, id] = v.split('|'), e = find(k, id); if (!e) return;
    E.modal('Edit date / note', `<div class="g2"><div class="f">Issue date<input id="d_d" type="date" value="${E.esc(e.issueDate || '')}"></div></div><div class="f">Note<input id="d_r" value="${E.esc(e.reason || '')}"></div>`,
      `<button class="btn" data-a="entHist" data-id="${v}">Back</button><button class="btn p" data-a="entEditSave" data-id="${v}">Save</button>`);
  };
  E.A.entEditSave = v => E.once('ee', async () => {
    E.need('admin'); const [k, id] = v.split('|'), e = find(k, id); if (!e) return;
    await E.save(K[k].col, { id, issueDate: E.val('d_d') || e.issueDate || '', reason: E.val('d_r') });
    E.log('Edited ' + k + ' details', k, E.wname(e.workerId), e.workerId); E.toast('Saved', 'success'); entHistView(k, Object.assign({}, e, { issueDate: E.val('d_d') || e.issueDate || '', reason: E.val('d_r') }));
  });

  /* ----- edit / delete one portion ----- */
  const readPortion = h => Object.assign({}, h, { type: E.val('h_t') || h.type, amountAdded: C().r2(E.num('h_a')), installmentAdded: C().r2(E.num('h_i')), startMonth: E.val('h_s'), date: E.val('h_d'), reason: E.val('h_r') });
  const readPayment = p => Object.assign({}, p, { date: E.val('p_d') || p.date, amount: C().r2(E.num('p_a')), note: E.val('p_n') });
  const editChange = c => c.hid ? portionChange(c.hid, readPortion) : paymentChange(c.pid, readPayment);
  function preview() {
    const c = E.modalCtx && E.modalCtx.edit, pv = E.$('e_pv'); if (!c || !pv) return;
    const e = find(c.k, c.id); if (!e) return;
    const v = trial(c.k, e, editChange(c)); pv.style.display = 'block';
    if (v.errors.length) { pv.className = 'ban r'; pv.textContent = v.errors[0]; return; }
    const n = v.next; pv.className = 'ban ' + (v.warnings.length ? 'w' : 'g');
    pv.textContent = `After this change: total ${fm(n.amount)} · monthly ${fm(n.installment)} · paid ${fm(n.paid)} · remaining ${fm(n.remaining)} · ${n.status}` + (v.warnings.length ? ' — ' + v.warnings[0] : '');
  }
  E.hooks.push(e => { const t = e.target; if (t && t.dataset && t.dataset.hook === 'ep') preview(); });
  const back = v => { const [k, id] = v.split('|'); return `<button class="btn" data-a="entHist" data-id="${k}|${id}">Back</button>`; };

  E.A.hEdit = v => {
    E.need('admin'); const [k, id, hid] = v.split('|'), e = find(k, id); if (!e || driftBlock(k, e)) return;
    const x = C().ensureHistory(e).find(h => h.id === hid); if (!x) return;
    E.modal('Edit portion — ' + E.wname(e.workerId), `<div class="g2"><div class="f">Type<input id="h_t" value="${E.esc(x.type || '')}" data-hook="ep"></div><div class="f">Amount<input id="h_a" type="number" step="0.01" inputmode="decimal" value="${x.amountAdded}" data-hook="ep"></div>
      <div class="f">Installment change (this portion adds to the monthly deduction; can be − or 0)<input id="h_i" type="number" step="0.01" inputmode="decimal" value="${x.installmentAdded}" data-hook="ep"></div><div class="f">First deduction month<input id="h_s" type="month" value="${E.esc(x.startMonth || e.startMonth || '')}" data-hook="ep"></div>
      <div class="f">Date<input id="h_d" type="date" value="${E.esc(x.date || '')}"></div></div><div class="f">Reason<input id="h_r" value="${E.esc(x.reason || '')}"></div><div id="e_pv" class="ban g" style="display:none"></div>`,
      `${back(v)}<button class="btn p" data-a="hSave" data-id="${v}">Save</button>`);
    E.modalCtx = { edit: { k, id, hid } }; preview();
  };
  E.A.hSave = v => E.once('hs', async () => {
    E.need('admin'); const [k, id, hid] = v.split('|'), e0 = find(k, id); if (!e0) return;
    const r = await mutate(k, id, portionChange(hid, h => Object.assign(readPortion(h), { editedAt: new Date().toISOString(), editedBy: E.who() })));
    done(k, e0, r, 'portion edited', 'Edited ' + k + ' portion');
  });
  E.A.hDel = v => {
    E.need('admin'); const [k, id, hid] = v.split('|'), e = find(k, id); if (!e || driftBlock(k, e)) return;
    if (C().ensureHistory(e).length < 2) return E.toast('This is the only portion. Delete the whole ' + what(k) + ' instead (✕ in the list).', 'error');
    const t = trial(k, e, portionChange(hid, () => null)); if (t.errors.length) return E.toast(t.errors[0], 'error');
    return E.secure(`Delete one portion of the ${what(k)} of ${E.wname(e.workerId)}. Afterwards: total ${fm(t.next.amount)}, monthly ${fm(t.next.installment)}, remaining ${fm(t.next.remaining)}.`, async () => {
      const r = await mutate(k, id, portionChange(hid, () => null)); done(k, e, r, 'portion deleted', 'Deleted ' + k + ' portion');
    });
  };

  /* ----- edit / delete one repayment or write-off ----- */
  E.A.mpEdit = v => {
    E.need('admin'); const [k, id, pid] = v.split('|'), e = find(k, id); if (!e || driftBlock(k, e)) return;
    const p = (e.manualPayments || []).find(x => x.id === pid); if (!p) return;
    E.modal((p.mode === 'writeoff' ? 'Edit write-off' : 'Edit repayment') + ' — ' + E.wname(e.workerId), `<div class="g2"><div class="f">Amount<input id="p_a" type="number" step="0.01" inputmode="decimal" value="${p.amount}" data-hook="ep"></div><div class="f">Date<input id="p_d" type="date" value="${E.esc(p.date || '')}"></div></div><div class="f">Note<input id="p_n" value="${E.esc(p.note || '')}"></div><div id="e_pv" class="ban g" style="display:none"></div>`,
      `${back(v)}<button class="btn p" data-a="mpSave" data-id="${v}">Save</button>`);
    E.modalCtx = { edit: { k, id, pid } }; preview();
  };
  E.A.mpSave = v => E.once('mps', async () => {
    E.need('admin'); const [k, id, pid] = v.split('|'), e0 = find(k, id); if (!e0) return;
    const r = await mutate(k, id, paymentChange(pid, p => Object.assign(readPayment(p), { editedAt: new Date().toISOString(), editedBy: E.who() })));
    done(k, e0, r, 'repayment edited', 'Edited ' + k + ' repayment');
  });
  E.A.mpDel = v => {
    E.need('admin'); const [k, id, pid] = v.split('|'), e = find(k, id); if (!e || driftBlock(k, e)) return;
    const p = (e.manualPayments || []).find(x => x.id === pid); if (!p) return;
    const t = trial(k, e, paymentChange(pid, () => null)); if (t.errors.length) return E.toast(t.errors[0], 'error');
    return E.secure(`Delete the ${p.mode === 'writeoff' ? 'write-off' : 'repayment'} of ${fm(p.amount)} on ${p.date || ''} for ${E.wname(e.workerId)}. Afterwards the remaining balance is ${fm(t.next.remaining)}.`, async () => {
      const r = await mutate(k, id, paymentChange(pid, () => null)); done(k, e, r, (p.mode === 'writeoff' ? 'write-off' : 'repayment') + ' of ' + fm(p.amount) + ' deleted', 'Deleted ' + k + ' repayment');
    });
  };

  /* ----- delete a whole entry (only when nothing depends on it) ----- */
  const blockers = (k, e) => {
    const K2 = C().KIND[k], why = [];
    const sl = E.D.salarySlips.filter(s => s.status !== 'Reversed' && (s[K2.arr] || []).some(x => x[K2.id] === e.id));
    if (sl.length) why.push('it is on pay slip ' + sl.map(s => `#${s.slipNo} (${E.mlabel(s.month)}, ${s.status})`).join(', ') + ' — reverse the Paid slip(s) or delete the Draft(s) first');
    if ((e.manualPayments || []).length) why.push('it has cash repayments / a write-off recorded — open it (✎ Edit) and delete those first');
    if (!sl.length && !(e.manualPayments || []).length && (e.paid || 0) > 0) why.push(`it shows ${fm(e.paid)} as paid but no slip or repayment backs that — run Data Tools → Health check → Repair first`);
    return why;
  };
  E.A.entDel = v => {
    E.need('admin'); const [k, id] = v.split('|'), e = find(k, id), T = K[k]; if (!e) return;
    const w = blockers(k, e); if (w.length) return E.toast('Cannot delete: ' + w.join('; ') + '.', 'error');
    return E.secure(`Delete ${T.label.toLowerCase()} of ${E.wname(e.workerId)} (${fm(e.amount)})`, async () => {
      const f = find(k, id), w2 = f ? blockers(k, f) : ['it no longer exists']; if (w2.length) return E.toast('Cannot delete: ' + w2.join('; ') + '.', 'error');
      await E.remove(T.col, id); E.log('Deleted ' + k, k, `${E.wname(e.workerId)}: ${fm(e.amount)}`, e.workerId); E.toast('Deleted', 'success');
    });
  };

  /* ---------- repayment outside payroll / write-off ---------- */
  E.A.entRepay = v => {
    const [k, id] = v.split('|'), e = find(k, id); if (!e) return;
    E.modal('Repayment — ' + E.wname(e.workerId), `<div class="ban">Remaining: <b>${E.fmt(e.remaining)}</b>. Use this when money is handed back in cash / bank, or when a balance is forgiven (worker left). Pay-slip deductions are recorded automatically and do not need this.</div>
      <div class="g2"><div class="f">Kind<select id="r_m">${E.opts([['cash', 'Cash / bank received'], ['writeoff', 'Write off (admin)']], 'cash')}</select></div><div class="f">Amount<input id="r_a" type="number" step="0.01" value="${e.remaining}"></div><div class="f">Date<input id="r_d" type="date" value="${E.today()}"></div><div class="f">Note<input id="r_n"></div></div>`,
      `<button class="btn" data-a="close">Cancel</button><button class="btn p" data-a="repaySave" data-id="${v}">Save</button>`);
  };
  E.A.repaySave = v => E.once('repay', async () => {
    E.need('editor'); const [k, id] = v.split('|'), mode = E.val('r_m'), amt = E.num('r_a'); if (mode === 'writeoff') E.need('admin');
    const run = async () => {
      await E.tx(async tx => {
        const ref = E.ref(K[k].col, id), s = await tx.get(ref), e = Object.assign({ id }, s.data());
        if (amt <= 0 || amt > (e.remaining || 0) + 0.005) throw new Error('Amount must be between 0.01 and the remaining balance (' + E.fmt(e.remaining) + ')');
        e.manualPayments = (e.manualPayments || []).concat([{ id: E.uid(), date: E.val('r_d') || E.today(), amount: C().r2(amt), mode, note: E.val('r_n'), by: E.who() }]);
        const st = C().settle(e, E.D.salarySlips, k);
        tx.set(ref, E.clean(E.stamp({ manualPayments: e.manualPayments, paid: st.paid, remaining: st.remaining, paidMonths: st.paidMonths, status: st.status }, false)), { merge: true });
      });
      const e = find(k, id); E.log(mode === 'writeoff' ? 'Wrote off ' + k : 'Repayment received', k, `${E.wname(e.workerId)}: ${E.fmt(amt)}`, e.workerId); E.closeM(); E.toast('Recorded', 'success');
    };
    return mode === 'writeoff' ? E.secure('Write off ' + E.fmt(amt), run) : run();
  });
})(window.ERP);
