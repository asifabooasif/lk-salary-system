/* Workers list + worker profile (tabs) + one-off additions / deductions. */
(E => {
  E.nav('People', 'workers', '👥', 'Workers');
  const f = { q: '', dept: '', st: 'Active', sort: 'nameAsc' }; let tab = 'overview';
  const wSlips = id => E.D.salarySlips.filter(s => s.workerId === id);
  const owed = (arr, id) => arr.filter(x => x.workerId === id && x.status === 'Active').reduce((a, x) => a + (x.remaining || 0), 0);
  E.initial = n => E.esc(((n || '?').trim()[0] || '?').toUpperCase());

  E.route('workers', 'Workers', () => {
    let ws = E.visibleWorkers().filter(w => (f.st ? (w.status || 'Active') === f.st : true));
    const q = f.q.toLowerCase();
    if (q) ws = ws.filter(w => [w.name, w.empId, w.department, w.position, w.phone].join(' ').toLowerCase().includes(q));
    if (f.dept) ws = ws.filter(w => w.department === f.dept);
    const S = { nameAsc: (a, b) => (a.name || '').localeCompare(b.name || ''), nameDesc: (a, b) => (b.name || '').localeCompare(a.name || ''), salaryDesc: (a, b) => b.salary - a.salary, salaryAsc: (a, b) => a.salary - b.salary, dateDesc: (a, b) => (b.joinDate || '').localeCompare(a.joinDate || '') };
    ws.sort(S[f.sort]);
    const pg = E.page('workers', ws);
    return `<div class="bar"><input id="w_q" placeholder="🔍 Search name, ID, phone…" value="${E.esc(f.q)}" style="flex:1;min-width:180px">
      <select id="w_d" data-hook="wf">${E.opts(allDepts(), f.dept, 'All departments')}</select>
      <select id="w_s" data-hook="wf">${E.opts(['Active', 'Inactive'], f.st, 'All')}</select>
      <select id="w_o" data-hook="wf">${E.opts([['nameAsc', 'Name A-Z'], ['nameDesc', 'Name Z-A'], ['salaryDesc', 'Highest salary'], ['salaryAsc', 'Lowest salary'], ['dateDesc', 'Newest']], f.sort)}</select>
      ${E.can('editor') ? '<button class="btn p" data-a="wAdd">➕ Add worker</button>' : ''}</div>
    ${E.tbl(['ID', 'Name', 'Position', 'Dept', ['Basic', 'r'], ['Loans', 'r'], ['Advances', 'r'], 'WhatsApp'], pg.rows.map(w => {
      const l = owed(E.D.loans, w.id), a = owed(E.D.advances, w.id);
      return { a: `class="clickable" data-a="wOpen" data-id="${w.id}"`, c: [`<b>${E.esc(w.empId)}</b>`, `<span class="b">${E.esc(w.name)}</span> ${(w.status || 'Active') !== 'Active' ? E.tag('Inactive', 'gray') : ''}`, E.esc(w.position), E.tag(w.department || '—'), E.fmt(w.salary), l ? E.tag(E.fmt(l), 'warn') : '', a ? E.tag(E.fmt(a), 'pink') : '', w.whatsapp ? E.tag('✓ ' + w.whatsapp, 'wa') : '<span class="muted">not set</span>'] };
    }), 'No workers found')}${pg.more}`;
  });
  E.hooks.push(e => {
    const t = e.target; if (!t.id) return;
    if (t.id === 'w_q' && e.type === 'input') { f.q = t.value; clearTimeout(E._wq); E._wq = setTimeout(() => { E.go(); const i = E.$('w_q'); if (i) { i.focus(); i.setSelectionRange(99, 99); } }, 250); }
    if (t.dataset && t.dataset.hook === 'wf' && e.type === 'change') { f.dept = E.$('w_d').value; f.st = E.$('w_s').value; f.sort = E.$('w_o').value; E.go(); }
  });
  E.A.wOpen = id => { location.hash = '#/worker/' + id; };

  /* ---------- add / edit ---------- */
  const fld = (id, label, val, type, extra) => `<div class="f">${label}<input id="${id}" type="${type || 'text'}" value="${E.esc(val ?? '')}" ${extra || ''}></div>`;
  /* every department known anywhere: the Departments list + the ones already on workers (so an edited worker's own department always shows) */
  const allDepts = cur => { const seen = {}, out = []; E.depts().concat((E.D.workers || []).map(x => x.department), [cur]).forEach(d => { d = String(d || '').trim(); if (d && !seen[d.toLowerCase()]) { seen[d.toLowerCase()] = 1; out.push(d); } }); return out.sort((a, b) => a.localeCompare(b)); };
  function form(w) {
    w = w || {};
    return `<div class="g2">${fld('w_name', 'Full name *', w.name || w.fullName || w.workerName)}${fld('w_emp', 'Employee ID (optional, made automatically if empty)', w.empId || w.employeeId || w.empNo)}
    ${fld('w_email', 'Email (also the worker\'s login email)', w.email, 'email')}${fld('w_pos', 'Position', w.position)}
    <div class="f">Department<select id="w_dep">${E.opts(allDepts(w.department), String(w.department || '').trim(), 'Select')}</select><input id="w_dep2" placeholder="…or type a new department" style="margin-top:6px"></div>${fld('w_sal', 'Basic salary *', w.salary, 'number', 'step="0.01" inputmode="decimal"')}
    ${fld('w_allow', 'Fixed allowances', w.allowances || 0, 'number', 'step="0.01" inputmode="decimal"')}${fld('w_ot', 'Overtime rate per hour (0 = off)', w.otRate || 0, 'number', 'step="0.01" inputmode="decimal"')}
    ${fld('w_join', 'Join date', w.joinDate || E.today(), 'date')}${fld('w_phone', 'Phone', w.phone, 'tel')}
    ${fld('w_wa', 'WhatsApp number', w.whatsapp, 'tel', 'placeholder="0771234567"')}${fld('w_nic', 'NIC / Tax ID', w.taxId)}
    ${fld('w_epf', 'EPF number', w.epfNo)}${fld('w_bank', 'Bank name', w.bank)}${fld('w_acc', 'Account number', w.account)}
    <div class="f">Status<select id="w_st">${E.opts(['Active', 'Inactive'], w.status || 'Active')}</select></div></div>
    <div class="f">Address<textarea id="w_addr">${E.esc(w.address || '')}</textarea></div>`;
  }
  E.A.wAdd = () => { E.need('editor'); E.modal('Add worker', form(), '<button class="btn" data-a="close">Cancel</button><button class="btn p" data-a="wSave">Save</button>', true); };
  E.A.wEdit = id => { E.need('editor'); E.modal('Edit worker', form(E.worker(id)), `<button class="btn" data-a="close">Cancel</button><button class="btn p" data-a="wSave" data-id="${id}">Save</button>`, true); };
  E.A.wSave = id => E.once('wsave', async () => {
    const o = { name: E.val('w_name'), empId: E.val('w_emp'), email: E.val('w_email').toLowerCase(), position: E.val('w_pos'), department: E.val('w_dep2') || E.val('w_dep'), salary: E.num('w_sal'), allowances: E.num('w_allow'), otRate: E.num('w_ot'),
      joinDate: E.val('w_join'), phone: E.val('w_phone'), whatsapp: E.val('w_wa'), taxId: E.val('w_nic'), epfNo: E.val('w_epf'), bank: E.val('w_bank'), account: E.val('w_acc'), status: E.val('w_st') || 'Active', address: E.$('w_addr').value.trim() };
    /* editing must never be blocked by a blank detail the record already lacked: only the name is truly required, the rest fall back to what is saved (or a sensible default) */
    const old = id ? (E.worker(id) || {}) : {}, same = (a, b) => String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase();
    o.name = o.name || old.name || old.fullName || '';
    if (!o.name) { const n = E.$('w_name'); if (n && n.focus) n.focus(); return E.toast('Please type the worker\'s name', 'error'); }
    o.empId = o.empId || old.empId || old.employeeId || ('EMP-' + String(1 + Math.max(0, ...E.D.workers.map(w => parseInt(String(w.empId || '').replace(/\D/g, ''), 10) || 0))).padStart(3, '0'));
    o.position = o.position || old.position || 'Worker'; o.department = o.department || old.department || 'Unassigned'; o.joinDate = o.joinDate || old.joinDate || E.today();
    if (!(o.salary >= 0)) return E.toast('Salary must be a number, 0 or more', 'error');
    if (!same(o.empId, old.empId) && E.D.workers.some(w => w.id !== id && same(w.empId, o.empId))) return E.toast('The Employee ID ' + o.empId + ' is used by another worker. Change it or leave it as it was.', 'error');
    if (o.email && !same(o.email, old.email) && E.D.workers.some(w => w.id !== id && same(w.email, o.email))) return E.toast('The email ' + o.email + ' belongs to another worker.', 'error');
    if (id) o.id = id;
    const nid = await E.save('workers', o);
    E.log(id ? 'Updated worker' : 'Added worker', 'worker', `${o.name} (${o.empId})`, nid);
    E.closeM(); E.toast(id ? 'Worker updated' : 'Worker added', 'success');
  });
  E.A.wDel = id => {
    E.need('admin'); const w = E.worker(id); if (!w) return;
    const dep = wSlips(id).length + E.D.loans.filter(x => x.workerId === id).length + E.D.advances.filter(x => x.workerId === id).length;
    if (dep) return E.toast(`${w.name} has ${dep} slip/loan/advance record(s). Mark the worker Inactive instead of deleting.`, 'error');
    if (!confirm('Delete ' + w.name + '? This cannot be undone.')) return;
    return E.remove('workers', id).then(() => { E.log('Deleted worker', 'worker', w.name, id); location.hash = '#/workers'; E.toast('Deleted', 'success'); });
  };
  E.A.wInvite = id => {
    E.need('admin'); const w = E.worker(id);
    if (!w || !w.email) return E.toast('Add the worker\'s email first', 'error');
    if (!confirm(`Let ${w.email} sign in and see only their own slips, loans and advances (Viewer)?`)) return;
    return E.fs.collection(E.cfg.usersCol).doc(w.email.toLowerCase()).set({ email: w.email.toLowerCase(), role: 'viewer', active: true, name: w.name, addedBy: E.me.email, updatedAt: new Date().toISOString() }, { merge: true }).then(() => { E.log('Invited worker', 'system', w.email, id); E.toast('Worker can now sign in as Viewer', 'success'); });
  };

  /* ---------- profile ---------- */
  E.route('worker', p => (E.worker(p) || {}).name || 'Worker', id => {
    const w = E.worker(id);
    if (!w || (!E.can('editor') && (w.email || '').toLowerCase() !== E.me.email.toLowerCase())) return E.empty('Worker not found');
    const slips = wSlips(id), paid = slips.filter(s => s.status === 'Paid');
    const loans = E.D.loans.filter(x => x.workerId === id), advs = E.D.advances.filter(x => x.workerId === id);
    const adds = E.D.additions.filter(x => x.workerId === id), deds = E.D.deductions.filter(x => x.workerId === id);
    const ed = E.can('editor'), ad = E.can('admin');
    const T = [['overview', 'Overview'], ['slips', 'Pay slips (' + slips.length + ')'], ['loans', 'Loans (' + loans.length + ')'], ['advances', 'Advances (' + advs.length + ')'], ['additions', 'Additions'], ['deductions', 'Deductions'], ['attendance', 'Attendance'], ['personal', 'Personal']];
    let body = '';
    if (tab === 'overview') body = `<div class="kp">${E.kpi('Paid slips', paid.length)}${E.kpi('Total paid (net)', E.fmt(paid.reduce((a, s) => a + s.net, 0)), '', 'g')}${E.kpi('Loan owed', E.fmt(owed(E.D.loans, id)), '', 'w')}${E.kpi('Advance owed', E.fmt(owed(E.D.advances, id)), '', 'p')}${E.kpi('Last slip', paid.length ? E.mlabel(paid.map(s => s.month).sort().pop()) : '—')}</div>`;
    if (tab === 'slips') body = E.tbl(['Slip #', 'Month', ['Basic', 'r'], ['Net', 'r'], 'Status', ''], slips.sort((a, b) => b.month.localeCompare(a.month)).map(s => [`<b>${E.esc(s.slipNo)}</b>`, E.mlabel(s.month), E.fmt(s.basic), `<b>${E.fmt(s.net)}</b>`, E.statusTag(s.status), `<button class="btn sm" data-a="slipView" data-id="${s.id}">View</button>`]), 'No slips yet');
    if (tab === 'loans' || tab === 'advances') { const arr = tab === 'loans' ? loans : advs; body = E.tbl(['Type', ['Total', 'r'], ['Installment', 'r'], ['Remaining', 'r'], 'Progress', 'Status'], arr.map(x => [E.esc(x.type), E.fmt(x.amount), E.fmt(x.installment), `<b class="bad">${E.fmt(x.remaining)}</b>`, `<div class="prog ${tab === 'loans' ? 'wr' : 'pk'}"><i style="width:${x.amount ? Math.min(100, (x.paid || 0) / x.amount * 100) : 0}%"></i></div>`, E.statusTag(x.status)]), 'None') + `<p><a class="lnk" href="#/ledger/${id}">Open full ledger →</a></p>`; }
    if (tab === 'additions' || tab === 'deductions') {
      const k = tab === 'additions' ? 'addition' : 'deduction', arr = (k === 'addition' ? adds : deds).sort((a, b) => (b.date || '').localeCompare(a.date || ''));
      body = (ed ? `<div class="bar"><button class="btn p" data-a="txAdd" data-id="${k}|${id}">➕ Add ${k}</button><span class="muted">One-off items for a month are picked up automatically by that month's pay slip.</span></div>` : '') +
        E.tbl(['Date', 'Type', 'Month', ['Amount', 'r'], 'Reason', 'Status', ''], arr.map(x => [x.date || '', E.tag(x.type), E.mlabel(x.month), `<b class="${k === 'addition' ? 'ok' : 'bad'}">${E.fmt(x.amount)}</b>`, E.esc(x.reason || ''), x.appliedSlip ? E.tag('On slip ' + x.appliedSlip, 'ok') : (x.source === 'pay_slip' ? E.tag('from slip', 'gray') : E.tag('pending', 'warn')),
          ed && !x.appliedSlip && x.source !== 'pay_slip' ? `<button class="btn sm" data-a="txEdit" data-id="${k}|${x.id}">Edit</button> ${ad ? `<button class="btn sm d" data-a="txDel" data-id="${k}|${x.id}">✕</button>` : ''}` : '']), 'None');
    }
    if (tab === 'attendance') body = E.attSummaryHtml ? E.attSummaryHtml(id) : '';
    if (tab === 'personal') body = `<div class="g2">${[['Name', w.name], ['Employee ID', w.empId], ['Email', w.email], ['Position', w.position], ['Department', w.department], ['Join date', w.joinDate], ['Phone', w.phone], ['WhatsApp', w.whatsapp], ['NIC / Tax ID', w.taxId], ['EPF no', w.epfNo], ['Bank', w.bank], ['Account', w.account], ['OT rate / hr', w.otRate ? E.fmt(w.otRate) : '—'], ['Address', w.address]].map(([a, b]) => `<div><span class="muted">${a}</span><br><b>${E.esc(b || '—')}</b></div>`).join('')}</div>${w.modifiedBy ? `<p class="muted" style="margin-top:14px">Last changed by ${E.esc(w.modifiedBy)} on ${E.esc(w.modifiedAt || '')}</p>` : ''}`;
    return `<div class="prof"><div class="av">${E.initial(w.name)}</div><div><h2>${E.esc(w.name)}</h2><div>${E.esc(w.empId)} · ${E.esc(w.position)} · ${E.esc(w.department)}</div><div style="opacity:.85">Joined ${E.esc(w.joinDate || '')} ${(w.status || 'Active') !== 'Active' ? '· INACTIVE' : ''}</div></div>
      <div class="qs"><div><small>Basic</small><b>${E.fmt(w.salary)}</b></div><div><small>Loans</small><b>${E.fmt(owed(E.D.loans, id))}</b></div><div><small>Advances</small><b>${E.fmt(owed(E.D.advances, id))}</b></div></div></div>
    <div class="bar"><a class="btn" href="#/workers">← Back</a>
      ${ed ? `<a class="btn ok" href="#/payslip/new~${id}">🧾 Create pay slip</a><button class="btn" data-a="wEdit" data-id="${id}">✏️ Edit</button><button class="btn" data-a="loanNew" data-id="${id}">🤝 Loan</button><button class="btn" data-a="advNew" data-id="${id}">💵 Advance</button>` : ''}
      ${w.whatsapp ? `<a class="btn wa" target="_blank" rel="noopener" href="https://wa.me/${E.waNumber ? E.waNumber(w.whatsapp) : ''}">WhatsApp</a>` : ''}
      ${ad && w.email ? `<button class="btn" data-a="wInvite" data-id="${id}">🔑 Let worker sign in</button>` : ''}${ad ? `<button class="btn d" data-a="wDel" data-id="${id}">🗑 Delete</button>` : ''}</div>
    <div class="tabs">${T.map(t => `<div class="tb ${tab === t[0] ? 'on' : ''}" data-a="wTab" data-id="${t[0]}">${t[1]}</div>`).join('')}</div>${body}`;
  });
  E.A.wTab = t => { tab = t; E.go(true); };

  /* ---------- one-off additions / deductions ---------- */
  const TYPES = { addition: ['Bonus', 'Overtime', 'Commission', 'Allowance', 'Arrears', 'Other'], deduction: ['Late penalty', 'Absence', 'Damage', 'Tax', 'Other'] };
  const txForm = (k, wid, t) => { t = t || {}; return `<div class="g2"><div class="f">Type<select id="t_type">${E.opts(TYPES[k], t.type, 'Select')}</select></div>${fld('t_amt', 'Amount *', t.amount, 'number', 'step="0.01" inputmode="decimal"')}${fld('t_month', 'For month *', t.month || E.thisMonth(), 'month')}${fld('t_date', 'Date', t.date || E.today(), 'date')}</div><div class="f">Reason / notes<textarea id="t_reason">${E.esc(t.reason || '')}</textarea></div>`; };
  E.A.txAdd = v => { const [k, wid] = v.split('|'); E.need('editor'); E.modal('Add ' + k, txForm(k, wid), `<button class="btn" data-a="close">Cancel</button><button class="btn p" data-a="txSave" data-id="${k}|${wid}|">Save</button>`); };
  E.A.txEdit = v => { const [k, id] = v.split('|'), t = (k === 'addition' ? E.D.additions : E.D.deductions).find(x => x.id === id); if (!t) return; E.modal('Edit ' + k, txForm(k, t.workerId, t), `<button class="btn" data-a="close">Cancel</button><button class="btn p" data-a="txSave" data-id="${k}|${t.workerId}|${id}">Save</button>`); };
  E.A.txSave = v => E.once('tx', async () => {
    const [k, wid, id] = v.split('|'), amt = E.num('t_amt'), m = E.val('t_month');
    if (!E.val('t_type')) return E.toast('Choose a type', 'error'); if (amt <= 0) return E.toast('Amount must be above 0', 'error'); if (!m) return E.toast('Choose the month', 'error');
    if (E.locked(m)) return E.toast(E.mlabel(m) + ' is locked (month closed)', 'error');
    const o = { workerId: wid, type: E.val('t_type'), amount: amt, month: m, date: E.val('t_date') || E.today(), reason: E.val('t_reason'), source: 'manual' }; if (id) o.id = id;
    const col = k === 'addition' ? 'additions' : 'deductions';
    await E.save(col, o); E.log((id ? 'Updated ' : 'Added ') + k, k, `${E.wname(wid)}: ${E.fmt(amt)} (${o.type}) for ${m}`, wid);
    E.closeM(); E.toast('Saved', 'success');
  });
  E.A.txDel = v => { const [k, id] = v.split('|'); if (!confirm('Delete this entry?')) return; return E.remove(k === 'addition' ? 'additions' : 'deductions', id).then(() => E.toast('Deleted', 'success')); };
})(window.ERP);
