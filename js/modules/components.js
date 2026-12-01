/* Master salary components. Types: earning, deduction, and NEW "employer" (EPF 12% / ETF 3% paid by the company: shown on the slip and reports, never deducted from the worker). */
(E => {
  E.nav('System', 'components', '🧩', 'Salary Components', 'admin');
  let tab = 'earning';
  E.route('components', 'Salary Components', () => {
    const all = E.D.salaryComponents, list = all.filter(c => c.type === tab);
    const lab = { fixed: 'Fixed', percentage: '% of base', perHour: 'Per hour', manual: 'Manual' };
    return `${!all.length ? `<div class="ban w">No components yet. <button class="btn sm p" data-a="cpSeed">Create the standard Sri Lanka set</button> (EPF 8% employee deduction, EPF 12% and ETF 3% employer contributions, on basic + fixed allowances)</div>` : ''}
    <div class="bar"><div class="tabs" style="flex:1;margin:0">${[['earning', '➕ Earnings'], ['deduction', '➖ Deductions'], ['employer', '🏢 Employer']].map(t => `<div class="tb ${tab === t[0] ? 'on' : ''}" data-a="cpTab" data-id="${t[0]}">${t[1]}</div>`).join('')}</div><button class="btn p" data-a="cpAdd">➕ Add component</button></div>
    ${E.tbl(['Name', 'Method', ['Default', 'r'], 'Applies to', 'Active', ''], list.map(c => [`<b>${E.esc(c.name)}</b>`, lab[c.calcType] + (c.calcType === 'percentage' ? ' of ' + (c.base === 'epf' ? 'basic + allowances' : 'basic') : ''), c.calcType === 'percentage' ? c.value + '%' : c.calcType === 'manual' ? '—' : E.fmt(c.value), (c.applicableWorkers || []).length ? (c.applicableWorkers.length + ' worker(s)') : 'All workers', c.active === false ? E.tag('Off', 'gray') : E.tag('On', 'ok'), `<button class="btn sm" data-a="cpEdit" data-id="${c.id}">Edit</button> <button class="btn sm d" data-a="cpDel" data-id="${c.id}">✕</button>`]), 'None in this group')}
    <p class="muted">Changing a component changes FUTURE slips only. Slips already finalised keep the amounts they were issued with.</p>`;
  }, { min: 'admin' });
  E.A.cpTab = t => { tab = t; E.go(); };
  E.A.cpSeed = () => E.once('seed', async () => {
    const S = [['EPF (Employee 8%)', 'deduction', 8], ['EPF (Employer 12%)', 'employer', 12], ['ETF (Employer 3%)', 'employer', 3]];
    for (const [name, type, value] of S) await E.save('salaryComponents', { name, type, calcType: 'percentage', value, base: 'epf', active: true, applicableWorkers: [] }, 'admin');
    E.log('Created standard components', 'component', 'EPF / ETF'); E.toast('Standard set created', 'success');
  });
  const form = c => { c = c || {}; return `<div class="g2"><div class="f">Name *<input id="cp_n" value="${E.esc(c.name || '')}"></div><div class="f">Type<select id="cp_t">${E.opts([['earning', 'Earning (added to pay)'], ['deduction', 'Deduction (taken from pay)'], ['employer', 'Employer contribution']], c.type || tab)}</select></div>
    <div class="f">Method<select id="cp_c">${E.opts([['fixed', 'Fixed amount'], ['percentage', 'Percentage'], ['perHour', 'Per hour (type hours × rate on the slip)'], ['manual', 'Manual (type on each slip)']], c.calcType || 'fixed')}</select></div><div class="f">Default value<input id="cp_v" type="number" step="0.01" value="${c.value ?? ''}"></div>
    <div class="f">Percentage of<select id="cp_b">${E.opts([['basic', 'Basic salary'], ['epf', 'Basic + fixed allowances']], c.base || 'basic')}</select></div><div class="f">Status<select id="cp_a">${E.opts([['true', 'Active'], ['false', 'Off']], c.active === false ? 'false' : 'true')}</select></div></div>
    <div class="f">Description<input id="cp_d" value="${E.esc(c.desc || '')}"></div><div class="f"><b>Applies to</b><span class="muted">Leave everyone unticked = all workers</span></div><div style="max-height:220px;overflow:auto;border:1px solid var(--bd);border-radius:10px;padding:8px">${E.D.workers.map(w => `<label style="display:flex;gap:8px;padding:4px"><input type="checkbox" class="cp_w" value="${w.id}" ${(c.applicableWorkers || []).includes(w.id) ? 'checked' : ''}> ${E.esc(w.name)} <span class="muted">${E.esc(w.empId)}</span></label>`).join('') || '<span class="muted">No workers yet</span>'}</div>`; };
  E.A.cpAdd = () => E.modal('Add component', form(), '<button class="btn" data-a="close">Cancel</button><button class="btn p" data-a="cpSave">Save</button>', true);
  E.A.cpEdit = id => E.modal('Edit component', form(E.D.salaryComponents.find(c => c.id === id)), `<button class="btn" data-a="close">Cancel</button><button class="btn p" data-a="cpSave" data-id="${id}">Save</button>`, true);
  E.A.cpSave = id => E.once('cps', async () => {
    const n = E.val('cp_n'); if (!n) return E.toast('Enter a name', 'error');
    const o = { name: n, type: E.val('cp_t'), calcType: E.val('cp_c'), value: E.num('cp_v'), base: E.val('cp_b'), active: E.val('cp_a') !== 'false', desc: E.val('cp_d'), applicableWorkers: [...document.querySelectorAll('.cp_w:checked')].map(x => x.value) }; if (id) o.id = id;
    await E.save('salaryComponents', o, 'admin'); E.log(id ? 'Updated component' : 'Added component', 'component', n + ' (' + o.type + ')'); tab = o.type; E.closeM(); E.toast('Saved', 'success');
  });
  E.A.cpDel = id => { const c = E.D.salaryComponents.find(x => x.id === id); if (!c || !confirm('Delete "' + c.name + '"? Past slips keep their amounts.')) return; return E.remove('salaryComponents', id).then(() => { E.log('Deleted component', 'component', c.name); E.toast('Deleted', 'success'); }); };
})(window.ERP);
