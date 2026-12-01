/* Pay slip builder + the ONE function that posts, edits, reverses and deletes slips (E.slipApply).
   E.slipApply runs as a single Firestore transaction: the slip, the loan / advance balances, the auto-recorded additions / deductions
   and the one-off items all change together or not at all. It reads the loans / advances FRESH inside the transaction, so two people
   posting at once cannot overdraw a balance or deduct the same month twice. */
(E => {
  E.nav('Payroll', 'payslip', '🧾', 'Create Pay Slip', 'editor');
  const C = () => E.calc;
  let ps = null;

  /* ---------- default rows for a worker + month ---------- */
  E.buildRows = (wid, month, ex) => {
    const w = E.worker(wid), rows = [], base = w.salary || 0, epfBase = base + (w.allowances || 0);
    const inEx = (arr, id) => ex && (arr || []).find(x => x.id === id);
    const push = r => { r.def = r.amount; if (ex) { const s = r.kind === 'earning' ? inEx(ex.earnings, r.id) : r.kind === 'employer' ? inEx(ex.employer, r.id) : inEx(ex.deductions, r.id); r.on = !!s; if (s) r.amount = s.amount; } else r.on = r.on !== false; rows.push(r); };
    push({ id: 'basic', kind: 'earning', name: 'Basic Salary', amount: base, note: 'From worker profile' });
    if ((w.allowances || 0) > 0) push({ id: 'allowances', kind: 'earning', name: 'Fixed Allowances', amount: w.allowances });
    E.D.salaryComponents.filter(c => c.active !== false).forEach(c => {
      if ((c.applicableWorkers || []).length && !c.applicableWorkers.includes(wid)) return;
      const b = c.base === 'epf' ? epfBase : base;
      push({ id: c.id, kind: c.type === 'employer' ? 'employer' : c.type, name: c.name, amount: C().componentDefault(c, b), note: c.calcType === 'percentage' ? c.value + '% of ' + (c.base === 'epf' ? 'basic + allowances' : 'basic') : c.calcType === 'manual' ? 'Type the amount' : '' });
    });
    /* loans & advances */
    ['loan', 'advance'].forEach(kind => {
      const K = C().KIND[kind], inSlip = id => ex && (ex[K.arr] || []).find(x => x[K.id] === id);
      E.D[kind === 'loan' ? 'loans' : 'advances'].filter(e => e.workerId === wid && (e.status === 'Active' || inSlip(e.id))).forEach(e => {
        const own = inSlip(e.id), due = C().planDeduction(e, month);
        if (!own && (due <= 0 || (e.paidMonths || []).includes(month))) return;
        push({ id: K.prefix + e.id, kind, ref: e.id, name: K.label + ' - ' + e.type, amount: own ? own.amount : due, note: 'Balance ' + E.fmt((e.remaining || 0) + (ex && ex.status === 'Paid' && own ? own.amount : 0)) });
        const r = rows[rows.length - 1]; if (!ex) r.amount = due;
      });
    });
    /* one-off additions / deductions recorded for this month and not yet on a slip */
    [['additions', 'earning', 'add'], ['deductions', 'deduction', 'ded']].forEach(([col, kind, tag]) => {
      E.D[col].filter(x => x.workerId === wid && x.month === month && x.source !== 'pay_slip' && (!x.appliedSlip || (ex && x.appliedSlip === ex.slipNo))).forEach(x => push({ id: tag + '_' + x.id, kind, oneoff: tag, ref: x.id, name: x.type + (x.reason ? ' (' + x.reason + ')' : ''), amount: x.amount, note: 'One-off, recorded ' + (x.date || '') }));
    });
    /* attendance suggestions */
    const att = E.attMonth ? E.attMonth(wid, month) : null;
    if (att) {
      if (att.ot > 0 && w.otRate > 0) push({ id: 'att_ot', kind: 'earning', name: `Overtime (${att.ot} h)`, amount: C().r2(att.ot * w.otRate * E.setting('otMult')), note: `${att.ot} h × ${E.fmt(w.otRate)} × ${E.setting('otMult')}` });
      if (E.setting('attDeduct') && (att.A || att.H)) push({ id: 'att_lop', kind: 'deduction', name: `No-pay (${att.A} absent${att.H ? ', ' + att.H + ' half' : ''})`, amount: C().noPay(base, E.setting('workDays'), att.A, att.H), note: `Basic ÷ ${E.setting('workDays')} working days` });
    }
    /* lines that were on the saved slip but no longer have a default (deleted component, custom line) */
    if (ex) {
      (ex.earnings || []).forEach(x => { if (!rows.some(r => r.id === x.id)) rows.push({ id: x.id, kind: 'earning', name: x.name, amount: x.amount, def: x.amount, on: true, custom: true }); });
      (ex.deductions || []).forEach(x => { if (!rows.some(r => r.id === x.id)) rows.push({ id: x.id, kind: x.kind || 'deduction', ref: x.kind === 'loan' ? x.id.replace('loan_', '') : x.kind === 'advance' ? x.id.replace('advance_', '') : undefined, name: x.name, amount: x.amount, def: x.amount, on: true, custom: !x.kind }); });
    }
    return rows;
  };

  /* ---------- the transaction ---------- */
  E.slipApply = async ({ id, doc, status }) => {
    E.need(status === 'Reversed' || status === 'DELETE' ? 'admin' : 'editor');
    const FV = firebase.firestore.FieldValue, K2 = C().KIND;
    const slipRef = E.ref('salarySlips', id || E.newId('salarySlips')), counterRef = E.ref('counters', 'slips');
    let out = null;
    await E.tx(async tx => {
      const exS = id ? await tx.get(slipRef) : null, ex = exS && exS.exists ? Object.assign({ id: exS.id }, exS.data()) : null;
      if (id && !ex) throw new Error('That slip no longer exists');
      const mth = doc ? doc.month : ex.month;
      if (E.locked(mth)) throw new Error(E.mlabel(mth) + ' is closed (locked). An admin can unlock it under Month Close.');
      if (status === 'Reversed' && (!ex || ex.status !== 'Paid')) throw new Error('Only a Paid slip can be reversed');
      if (status === 'DELETE' && ex && ex.status === 'Paid') throw new Error('A Paid slip cannot be deleted. Reverse it first.');
      const exPaid = !!ex && ex.status === 'Paid', newPaid = status === 'Paid';
      /* ---- all reads first ---- */
      const want = new Map(), addW = (kind, arr, key) => (arr || []).forEach(x => want.set(kind + '|' + x[key], { kind, id: x[key] }));
      if (ex) { addW('loan', ex.loansDeducted, 'loanId'); addW('advance', ex.advancesDeducted, 'advanceId'); }
      if (doc) { addW('loan', doc.loansDeducted, 'loanId'); addW('advance', doc.advancesDeducted, 'advanceId'); }
      const ents = {};
      for (const [k, v] of want) { const s = await tx.get(E.ref(v.kind === 'loan' ? 'loans' : 'advances', v.id)); if (s.exists) ents[k] = Object.assign({ id: s.id }, s.data()); }
      const one = {};
      const oneIds = [['additions', (ex && ex.appliedAdditions) || []], ['additions', (doc && doc.appliedAdditions) || []], ['deductions', (ex && ex.appliedDeductions) || []], ['deductions', (doc && doc.appliedDeductions) || []]];
      for (const [col, ids] of oneIds) for (const oid of ids) { const key = col + '|' + oid; if (!(key in one)) { const s = await tx.get(E.ref(col, oid)); one[key] = s.exists; } }
      let counter = null;
      if (doc && (!ex || !ex.slipNo)) { const cs = await tx.get(counterRef); counter = cs.exists ? cs.data() : {}; }

      /* ---- compute ---- */
      if (newPaid) for (const [kind, arr, key] of [['loan', doc.loansDeducted, 'loanId'], ['advance', doc.advancesDeducted, 'advanceId']]) for (const x of arr) if (!ents[kind + '|' + x[key]]) throw new Error('A ' + K2[kind].label.toLowerCase() + ' on this slip no longer exists. Reload and rebuild the slip.');
      const upd = {};
      Object.keys(ents).forEach(k => {
        const e = ents[k], kind = k.split('|')[0], K = K2[kind];
        let paid = e.paid || 0, rem = e.remaining || 0, months = (e.paidMonths || []).slice();
        if (exPaid) (ex[K.arr] || []).filter(x => x[K.id] === e.id).forEach(x => { paid -= x.amount; rem += x.amount; months = months.filter(m => m !== ex.month); });
        if (newPaid) (doc[K.arr] || []).filter(x => x[K.id] === e.id).forEach(x => {
          if (x.amount > rem + 0.005) throw new Error(`${K.label} deduction ${E.fmt(x.amount)} is more than the balance ${E.fmt(rem)} (${e.type}, ${E.wname(e.workerId)}).`);
          if (months.includes(mth)) throw new Error(`The ${K.label.toLowerCase()} (${e.type}) was already deducted for ${E.mlabel(mth)} on another slip.`);
          paid += x.amount; rem -= x.amount; months.push(mth);
        });
        paid = C().r2(Math.max(0, paid)); rem = C().r2(Math.max(0, rem)); if (rem <= 0.01) rem = 0;
        upd[k] = { paid, remaining: rem, paidMonths: months.sort(), status: rem <= 0 ? 'Completed' : 'Active' };
      });
      let slipNo = ex && ex.slipNo;
      if (doc && !slipNo) { const key = 'm' + mth, n = (counter[key] || 0) + 1; slipNo = 'SL-' + mth.slice(2, 4) + mth.slice(5) + '-' + String(n).padStart(4, '0'); counter = { key, n }; }
      const autoRows = s => { const o = []; (s.earnings || []).forEach(e => { if (!['basic', 'allowances'].includes(e.id) && !/^add_/.test(e.id)) o.push(['additions', e]); }); (s.deductions || []).forEach(d => { if (d.kind === 'loan' || d.kind === 'advance' || /^ded_/.test(d.id)) return; o.push(['deductions', d]); }); return o; };
      const autoId = r => 's_' + slipRef.id + '_' + String(r.id).replace(/[^A-Za-z0-9_-]/g, '');
      const newAuto = newPaid ? autoRows(doc) : [], keep = new Set(newAuto.map(([c, r]) => c + '|' + autoId(r)));

      /* ---- writes ---- */
      Object.keys(upd).forEach(k => { const kind = k.split('|')[0]; tx.set(E.ref(kind === 'loan' ? 'loans' : 'advances', ents[k].id), E.clean(E.stamp(upd[k], false)), { merge: true }); });
      if (ex) autoRows(ex).forEach(([c, r]) => { if (!keep.has(c + '|' + autoId(r))) tx.delete(E.ref(c, autoId(r))); });
      newAuto.forEach(([c, r]) => tx.set(E.ref(c, autoId(r)), E.clean(E.stamp({ workerId: doc.workerId, type: r.name, amount: r.amount, month: mth, date: E.today(), reason: 'Auto-recorded from slip #' + slipNo, componentId: r.id, slipNo, slipId: slipRef.id, source: 'pay_slip' }, true))));
      const claim = (col, oldIds, newIds) => {
        (oldIds || []).forEach(oid => { if (exPaid && !(newIds || []).includes(oid) && one[col + '|' + oid]) tx.set(E.ref(col, oid), { appliedSlip: FV.delete(), appliedSlipId: FV.delete() }, { merge: true }); });
        (newIds || []).forEach(oid => { if (one[col + '|' + oid]) tx.set(E.ref(col, oid), { appliedSlip: slipNo, appliedSlipId: slipRef.id }, { merge: true }); });
      };
      claim('additions', ex && ex.appliedAdditions, newPaid ? doc.appliedAdditions : []);
      claim('deductions', ex && ex.appliedDeductions, newPaid ? doc.appliedDeductions : []);

      if (status === 'DELETE') { tx.delete(slipRef); out = { id: slipRef.id, deleted: true, ex }; return; }
      if (status === 'Reversed') { tx.set(slipRef, { status: 'Reversed', reversedAt: new Date().toISOString(), reversedBy: E.who(), reversedByEmail: E.me.email }, { merge: true }); out = Object.assign({}, ex, { status: 'Reversed' }); return; }
      if (counter && counter.key) tx.set(counterRef, { [counter.key]: counter.n }, { merge: true });
      const full = Object.assign({}, ex ? Object.assign({}, ex) : {}, doc, { slipNo, status });
      delete full.id;
      full.createdAt = (ex && ex.createdAt) || E.today(); full.createdTime = (ex && ex.createdTime) || new Date().toISOString();
      if (newPaid) { full.finalizedAt = new Date().toISOString(); full.finalizedBy = E.who(); } else { full.finalizedAt = (ex && ex.finalizedAt) || null; full.finalizedBy = (ex && ex.finalizedBy) || null; }
      E.stamp(full, false);
      tx.set(slipRef, E.clean(full), { merge: true });
      out = Object.assign({ id: slipRef.id }, full);
    });
    return out;
  };

  /* shared by the builder and the Payroll Run */
  E.slipDocFromRows = (wid, month, notes, rows) => Object.assign({ workerId: wid, month, notes: notes || '' }, C().slipFromRows(rows));
  E.postSlip = async (wid, month, notes, rows, status, existingId) => {
    const d = E.slipDocFromRows(wid, month, notes, rows);
    if (!d.earnings.length) throw new Error('A slip needs at least one earning');
    if (status === 'Paid' && d.net < 0) throw new Error('Net salary is negative (' + E.fmt(d.net) + '). Reduce the deductions first.');
    const dup = E.D.salarySlips.find(s => s.workerId === wid && s.month === month && s.status !== 'Reversed' && s.id !== existingId);
    if (dup) throw new Error('This worker already has slip #' + dup.slipNo + ' (' + dup.status + ') for ' + E.mlabel(month) + '. Open it from Slip History to edit.');
    const out = await E.slipApply({ id: existingId, doc: d, status });
    E.log(status === 'Paid' ? (existingId ? 'Updated paid slip' : 'Finalised pay slip') : 'Saved draft slip', 'slip', `${E.wname(wid)} #${out.slipNo}: net ${E.fmt(d.net)} (${month})`, wid);
    return out;
  };

  /* ---------- the screen ---------- */
  const slipFor = (wid, m) => E.D.salarySlips.find(s => s.workerId === wid && s.month === m && s.status !== 'Reversed');
  function load() {
    if (!ps.workerId || !ps.month) { ps.rows = []; ps.slipId = null; return; }
    const ex = slipFor(ps.workerId, ps.month); ps.slipId = ex ? ex.id : null; ps.exStatus = ex ? ex.status : null;
    if (ex && !ps.notes) ps.notes = ex.notes || '';
    ps.rows = E.buildRows(ps.workerId, ps.month, ex);
  }
  E.route('payslip', 'Create Pay Slip', p => {
    if (!ps || ps.key !== p) {
      ps = { key: p, workerId: '', month: E.thisMonth(), notes: '', rows: [] };
      if (p.startsWith('new~')) ps.workerId = p.slice(4);
      else if (p && p !== 'new') { const s = E.D.salarySlips.find(x => x.id === p); if (s) { ps.workerId = s.workerId; ps.month = s.month; } }
      load();
    }
    const ws = E.activeWorkers().concat(ps.workerId && !E.activeWorkers().some(w => w.id === ps.workerId) && E.worker(ps.workerId) ? [E.worker(ps.workerId)] : []);
    const ex = ps.slipId ? E.D.salarySlips.find(s => s.id === ps.slipId) : null;
    const lockMsg = E.locked(ps.month) ? `<div class="ban r">🔒 ${E.mlabel(ps.month)} is closed. Unlock it under Month Close to change slips for this month.</div>` : '';
    return `<div class="card"><div class="g3"><div class="f">Worker *<select id="p_w" data-hook="psel">${E.opts(ws.map(w => [w.id, w.name + ' (' + w.empId + ')']), ps.workerId, 'Select worker')}</select></div>
      <div class="f">For month *<input type="month" id="p_m" value="${ps.month}" data-hook="psel"></div><div class="f">Slip notes<input id="p_n" value="${E.esc(ps.notes)}" data-hook="pnote" placeholder="Optional"></div></div></div>
    ${lockMsg}${ex ? `<div class="ban w">✏️ Editing existing slip <b>#${E.esc(ex.slipNo)}</b> (${ex.status}). ${ex.status === 'Paid' ? 'Saving will reverse its loan/advance deductions and apply the new ones in one safe step.' : ''}</div>` : ''}
    ${ps.workerId && ps.month ? body() : E.empty('Choose a worker and month to see the default amounts', '🧾')}`;
  }, { live: false, min: 'editor' });

  const rowHtml = (r, i) => `<div class="sr ${r.kind === 'loan' ? 'loan' : r.kind === 'advance' ? 'advance' : r.oneoff ? 'oneoff' : ''} ${r.on ? '' : 'off'}" data-i="${i}">
    <div><span class="nm">${r.kind === 'loan' ? '🤝 ' : r.kind === 'advance' ? '💵 ' : ''}${E.esc(r.name)}</span><small>${E.esc(r.note || '')}</small></div>
    <input type="number" step="0.01" inputmode="decimal" value="${r.amount}" data-hook="prow" data-i="${i}"><small>Default ${E.fmt(r.def)}</small>
    <label style="display:flex;gap:6px;align-items:center"><input type="checkbox" data-hook="prow" data-i="${i}" ${r.on ? 'checked' : ''}> Include</label></div>`;
  function body() {
    const sec = (title, kinds, color) => `<div class="card"><h3 style="color:${color}">${title}</h3>${ps.rows.map((r, i) => kinds.includes(r.kind) ? rowHtml(r, i) : '').join('') || '<p class="muted">None</p>'}</div>`;
    const paidEx = ps.exStatus === 'Paid';
    E.post.push(sum);
    return `${sec('➕ EARNINGS', ['earning'], 'var(--g)')}${sec('➖ DEDUCTIONS', ['deduction', 'loan', 'advance'], 'var(--r2)')}
    ${ps.rows.some(r => r.kind === 'employer') ? sec('🏢 EMPLOYER CONTRIBUTIONS (not deducted from the worker)', ['employer'], 'var(--t3)') : ''}
    <div class="sum" id="p_sum"></div><div id="p_warn"></div>
    <div class="bar" style="margin-top:14px"><button class="btn ok" data-a="psPost">✅ ${paidEx ? 'Update paid slip' : 'Finalise slip'}</button>${paidEx ? '' : '<button class="btn" data-a="psDraft">💾 Save draft</button>'}<button class="btn" data-a="psPreview">👁 Preview</button><button class="btn" data-a="psLine">➕ Custom line</button><button class="btn" data-a="psReset">↺ Reset to defaults</button></div>`;
  }
  function sum() {
    const el = E.$('p_sum'); if (!el) return; const d = C().slipFromRows(ps.rows);
    el.innerHTML = `<div><small>Basic</small><b>${E.fmt(d.basic)}</b></div><div><small>Total earnings</small><b>${E.fmt(d.gross)}</b></div><div><small>Deductions</small><b>${E.fmt(d.totalDeductions)}</b></div><div class="net"><small>NET SALARY</small><b>${E.fmt(d.net)}</b></div>`;
    const w = E.$('p_warn'); if (w) w.innerHTML = d.net < 0 ? '<div class="ban r">Net salary is negative. Reduce deductions before finalising.</div>' : '';
  }
  E.hooks.push(e => {
    const t = e.target; if (!t.dataset || !ps) return;
    if (t.dataset.hook === 'psel' && e.type === 'change') { ps.workerId = E.$('p_w').value; ps.month = E.$('p_m').value; ps.notes = ''; load(); E.go(true); }
    if (t.dataset.hook === 'pnote') ps.notes = t.value;
    if (t.dataset.hook === 'prow') {
      const r = ps.rows[+t.dataset.i]; if (!r) return;
      if (t.type === 'checkbox') { r.on = t.checked; t.closest('.sr').classList.toggle('off', !r.on); } else r.amount = parseFloat(t.value) || 0;
      sum();
    }
  });
  E.A.psReset = () => { load(); E.go(true); };
  E.A.psLine = () => E.modal('Custom line', `<div class="g2"><div class="f">Name<input id="cl_n"></div><div class="f">Type<select id="cl_t"><option value="earning">Earning</option><option value="deduction">Deduction</option></select></div><div class="f">Amount<input id="cl_a" type="number" step="0.01"></div></div>`, '<button class="btn" data-a="close">Cancel</button><button class="btn p" data-a="psLineOk">Add</button>');
  E.A.psLineOk = () => { const n = E.val('cl_n'), a = E.num('cl_a'); if (!n || a <= 0) return E.toast('Enter a name and an amount', 'error'); ps.rows.push({ id: 'custom_' + E.uid(), kind: E.val('cl_t'), name: n, amount: a, def: a, on: true, custom: true }); E.closeM(); E.go(true); };
  E.A.psPreview = () => { const d = E.slipDocFromRows(ps.workerId, ps.month, ps.notes, ps.rows); E.slipPreview(Object.assign({ slipNo: 'PREVIEW', status: 'Draft' }, d)); };
  const run = status => E.once('post', async () => {
    const d = E.slipDocFromRows(ps.workerId, ps.month, ps.notes, ps.rows);
    if (status === 'Paid' && !confirm(`Finalise the slip for ${E.wname(ps.workerId)} (${E.mlabel(ps.month)})?\nNet salary: ${E.fmt(d.net)}\nLoan / advance balances will be updated.`)) return;
    const out = await E.postSlip(ps.workerId, ps.month, ps.notes, ps.rows, status, ps.slipId);
    ps.slipId = out.id; ps.exStatus = out.status;
    if (status === 'Paid') E.afterSlip(out); else E.toast('Draft saved', 'success');
    load(); E.go(true);
  });
  E.A.psPost = () => run('Paid'); E.A.psDraft = () => run('Draft');
})(window.ERP);
