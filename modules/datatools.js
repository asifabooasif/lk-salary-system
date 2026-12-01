/* Data tools: health check + repair, backup, restore, erase. Admin only; destructive actions need the security code AND a typed word. */
(E => {
  E.nav('System', 'datatools', '🧰', 'Data Tools', 'admin');
  const C = () => E.calc;
  /* find every inconsistency; entity balances are compared with what the Paid slips + repayments really say */
  E.healthIssues = () => {
    const out = [], slips = E.D.salarySlips;
    ['loan', 'advance'].forEach(k => E.D[k === 'loan' ? 'loans' : 'advances'].forEach(e => {
      const st = C().settle(e, slips, k), lab = `${C().KIND[k].label} of ${E.wname(e.workerId)} (${e.type})`;
      if (Math.abs((e.paid || 0) - st.paid) > 0.01 || Math.abs((e.remaining || 0) - st.remaining) > 0.01 || e.status !== st.status) out.push({ sev: 'bad', msg: `${lab}: stored paid ${E.fmt(e.paid || 0)} / remaining ${E.fmt(e.remaining || 0)} but slips say paid ${E.fmt(st.paid)} / remaining ${E.fmt(st.remaining)}`, fix: { k, id: e.id, st } });
      const dr = C().drift(e); if (dr) out.push({ sev: 'warn', msg: `${lab}: stored total ${E.fmt(dr.storedAmount)} / monthly ${E.fmt(dr.storedInstallment)} but its portions add up to ${E.fmt(dr.histAmount)} / ${E.fmt(dr.histInstallment)}. Open it in Loans / Salary Advances → ✎ Edit → Fix totals.` });
    }));
    const seen = {}; slips.filter(s => s.status !== 'Reversed').forEach(s => { const key = s.workerId + '|' + s.month; (seen[key] = seen[key] || []).push(s); });
    Object.values(seen).filter(a => a.length > 1).forEach(a => out.push({ sev: 'bad', msg: `${E.wname(a[0].workerId)} has ${a.length} live slips for ${E.mlabel(a[0].month)}: ${a.map(s => '#' + s.slipNo).join(', ')}` }));
    slips.forEach(s => {
      if (!E.worker(s.workerId)) out.push({ sev: 'warn', msg: `Slip #${s.slipNo} belongs to a worker that no longer exists` });
      if (s.status === 'Paid') { const t = C().slipTotals(s.earnings, s.deductions); if (Math.abs(t.net - (s.net || 0)) > 0.01) out.push({ sev: 'warn', msg: `Slip #${s.slipNo}: stored net ${E.fmt(s.net)} but its lines add up to ${E.fmt(t.net)}` }); if (s.net < 0) out.push({ sev: 'warn', msg: `Slip #${s.slipNo} has a negative net` }); }
    });
    return out;
  };
  const dl = (name, o) => E.download(name, JSON.stringify(o, null, 1), 'application/json');
  E.route('datatools', 'Data Tools', () => {
    const iss = E.healthIssues();
    return `<div class="card"><h3>🩺 Health check</h3>${iss.length ? iss.map(i => `<div class="ban ${i.sev === 'bad' ? 'r' : 'w'}">${E.esc(i.msg)}</div>`).join('') + (iss.some(i => i.fix) ? '<button class="btn p" data-a="hcFix">Repair loan / advance balances from the slips</button>' : '') : '<div class="ban g">✅ Everything adds up: every loan and advance balance matches the pay slips, no duplicate slips.</div>'}</div>
    <div class="card"><h3>💾 Backup</h3><p class="muted" style="margin-bottom:10px">Downloads every collection and setting as one JSON file. Do this before big changes, and monthly.</p><button class="btn p" data-a="bkExport">⬇ Download full backup</button></div>
    <div class="card"><h3>♻️ Restore</h3><p class="muted" style="margin-bottom:10px">Re-writes documents from a backup file (same IDs are overwritten, other documents stay). Needs the security code.</p><input type="file" accept=".json" id="rs_f"> <button class="btn" data-a="bkRestore">Restore from file</button></div>
    <div class="card"><h3>🔧 Tidy</h3><button class="btn" data-a="dtUsers">Convert user-role IDs to lowercase e-mail</button> <span class="muted">(needed once if old role entries were typed with capital letters)</span></div>
    <div class="card" style="border-color:var(--r2)"><h3 class="bad">🗑 Erase data</h3><p class="muted" style="margin-bottom:10px">Choose what to remove. Cannot be undone — download a backup first.</p>
      ${[['slips', 'Pay slips, auto-recorded additions / deductions and slip numbering'], ['lend', 'Loans and advances'], ['att', 'Attendance'], ['adhoc', 'One-off additions and deductions'], ['workers', 'Workers'], ['setup', 'Components and departments'], ['log', 'Activity log'], ['all', 'EVERYTHING above']].map(x => `<label style="display:flex;gap:8px;margin:5px 0"><input type="checkbox" class="er" value="${x[0]}"> ${x[1]}</label>`).join('')}
      <button class="btn d" data-a="erase">Erase selected…</button></div>`;
  }, { min: 'admin' });
  E.A.hcFix = () => E.secure('Repair balances from the pay slips', async () => {
    const b = E.batch(); let n = 0; E.healthIssues().filter(i => i.fix).forEach(i => { const { k, id, st } = i.fix; b.set(E.ref(k === 'loan' ? 'loans' : 'advances', id), E.clean(E.stamp({ paid: st.paid, remaining: st.remaining, paidMonths: st.paidMonths, status: st.status }, false)), { merge: true }); n++; });
    await b.commit(); E.log('Repaired balances', 'system', n + ' record(s)'); E.toast(n + ' balance(s) repaired', 'success');
  });
  E.A.bkExport = async () => {
    const o = { app: 'lanka-salary', version: E.cfg.version, exportedAt: new Date().toISOString(), collections: {}, settings: {} };
    for (const c of E.cfg.cols.concat(['timeline', 'counters'])) o.collections[c] = (await E.fs.collection(c).get()).docs.map(d => Object.assign({ _id: d.id }, d.data()));
    for (const c of E.cfg.cfgDocs) { const s = await E.fs.collection(c).doc('config').get(); if (s.exists) o.settings[c] = s.data(); }
    o.collections[E.cfg.usersCol] = (await E.fs.collection(E.cfg.usersCol).get()).docs.map(d => Object.assign({ _id: d.id }, d.data()));
    dl('lanka-salary-backup-' + E.today() + '.json', o); E.log('Backup downloaded', 'system', ''); E.toast('Backup downloaded', 'success');
  };
  async function commitAll(ops) { for (let i = 0; i < ops.length; i += 400) { const b = E.batch(); ops.slice(i, i + 400).forEach(f => f(b)); await b.commit(); } }
  E.A.bkRestore = async () => {
    const f = E.$('rs_f').files[0]; if (!f) return E.toast('Choose a backup file first', 'error');
    let o; try { o = JSON.parse(await f.text()); } catch (e) { return E.toast('That file is not a valid backup', 'error'); } if (o.app !== 'lanka-salary') return E.toast('This is not a Lanka salary backup', 'error');
    if (prompt('Type RESTORE to write ' + Object.values(o.collections).reduce((a, x) => a + x.length, 0) + ' documents from the backup:') !== 'RESTORE') return;
    return E.secure('Restore from backup ' + (o.exportedAt || ''), async () => {
      const ops = []; Object.keys(o.collections).forEach(c => o.collections[c].forEach(d => { const id = d._id, x = Object.assign({}, d); delete x._id; ops.push(b => b.set(E.ref(c, id), x)); }));
      Object.keys(o.settings || {}).forEach(c => ops.push(b => b.set(E.ref(c, 'config'), o.settings[c])));
      await commitAll(ops); E.log('Restored backup', 'system', (o.exportedAt || '') + ', ' + ops.length + ' docs'); E.toast('Restored ' + ops.length + ' documents', 'success');
    });
  };
  E.A.dtUsers = () => E.secure('Normalise user-role IDs', async () => {
    const s = await E.fs.collection(E.cfg.usersCol).get(), ops = []; s.docs.forEach(d => { const l = d.id.toLowerCase(); if (l !== d.id) { ops.push(b => b.set(E.ref(E.cfg.usersCol, l), Object.assign({}, d.data(), { email: l }))); ops.push(b => b.delete(d.ref)); } });
    await commitAll(ops); E.toast(ops.length ? 'Converted' : 'Nothing to convert', 'success');
  });
  E.A.erase = () => {
    const sel = [...document.querySelectorAll('.er:checked')].map(x => x.value); if (!sel.length) return E.toast('Tick what to erase', 'error');
    const all = sel.includes('all'), has = k => all || sel.includes(k);
    const map = { slips: ['salarySlips', 'counters'], lend: ['loans', 'advances'], att: ['attendance'], workers: ['workers'], setup: ['salaryComponents', 'departments'], log: ['timeline'] };
    if (prompt('This permanently deletes the selected data.\nType DELETE to continue:') !== 'DELETE') return;
    return E.secure('ERASE: ' + sel.join(', '), async () => {
      const cols = new Set(); Object.keys(map).forEach(k => { if (has(k)) map[k].forEach(c => cols.add(c)); });
      let n = 0; for (const c of cols) { const s = await E.fs.collection(c).get(); await commitAll(s.docs.map(d => b => b.delete(d.ref))); n += s.size; }
      if (has('slips') || has('adhoc')) { for (const c of ['additions', 'deductions']) { const s = await E.fs.collection(c).get(); const del = s.docs.filter(d => has('adhoc') || d.data().source === 'pay_slip'); await commitAll(del.map(d => b => b.delete(d.ref))); n += del.length; } }
      E.log('Erased data', 'system', sel.join(', ') + ' (' + n + ' docs)'); E.toast('Erased ' + n + ' documents', 'success');
    });
  };
})(window.ERP);
