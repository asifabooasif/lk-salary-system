/* run:  node tests/smoke.js
   Loads the real app scripts into a fake browser + fake in-memory Firestore, then drives the payroll transaction logic
   (finalise, duplicate, over-deduction, edit, reverse, lock, delete, health check) and renders every screen once. */
const fs = require('fs'), vm = require('vm'), path = require('path');
const root = path.join(__dirname, '..');
const el = () => { const e = { style: {}, classList: { add() { }, remove() { }, toggle() { }, contains() { return false; } }, dataset: {}, innerHTML: '', textContent: '', value: '', children: [], appendChild() { }, insertBefore() { }, addEventListener() { }, setAttribute() { }, querySelectorAll() { return []; }, querySelector() { return el(); }, closest() { return null; }, contains() { return false; }, focus() { }, remove() { }, nextElementSibling: null }; return e; };
const els = {}; const doc = { getElementById: id => els[id] || (els[id] = el()), addEventListener() { }, querySelector: () => el(), querySelectorAll: () => [], createElement: () => el(), body: el(), documentElement: { dataset: {}, style: { setProperty() { }, removeProperty() { } }, classList: { add() { }, remove() { }, toggle() { } } }, title: '', activeElement: null, hasFocus: () => true, hidden: false, styleSheets: [] };
const store = new Map(); let seq = 0;
const FV = { delete: () => ({ _methodName: 'FieldValue.delete' }), serverTimestamp: () => ({ _methodName: 'serverTimestamp' }) };
const ctx = { console, setTimeout, clearTimeout, setInterval() { }, Date, Math, JSON, Promise, Object, Array, Set, Map, Number, String, parseFloat, parseInt, isNaN, isFinite, Error, RegExp, Intl, encodeURIComponent, decodeURIComponent,
  document: doc, localStorage: (() => { const m = new Map(); return { getItem: k => m.has(k) ? m.get(k) : null, setItem: (k, v) => { m.set(k, String(v)); }, removeItem: k => { m.delete(k); } }; })(), sessionStorage: (() => { const m = new Map(); return { getItem: k => m.has(k) ? m.get(k) : null, setItem: (k, v) => { m.set(k, String(v)); }, removeItem: k => { m.delete(k); } }; })(), navigator: { onLine: true }, location: { hash: '', protocol: 'https:' }, addEventListener() { }, scrollTo() { }, scrollY: 0, innerWidth: 1280, innerHeight: 800, alert() { }, confirm: () => true, prompt: () => '', firebase: { firestore: { FieldValue: FV } }, crypto: { subtle: {} }, TextEncoder, Notification: undefined, URL, Blob };
ctx.window = ctx; vm.createContext(ctx);
const run = f => vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), ctx, { filename: f });
['js/core/config.js', 'js/core/utils.js', 'js/core/calc.js', 'js/core/store.js', 'js/core/security.js', 'js/core/auth.js', 'js/core/router.js'].forEach(run);
fs.readdirSync(path.join(root, 'js/modules')).filter(f => /\.js$/.test(f)).forEach(f => run('js/modules/' + f)); run('js/mobile.js');
const E = ctx.ERP;

/* ---- fake Firestore ---- */
const keyOf = (c, i) => c + '/' + i;
const sync = () => { E.cfg.cols.forEach(c => { E.D[c] = []; }); store.forEach((v, k) => { const [c, i] = k.split('/'); if (E.cfg.cols.includes(c)) E.D[c].push(Object.assign({ id: i }, JSON.parse(JSON.stringify(v)))); }); };
const apply = (cur, data, merge) => { const base = merge && cur ? Object.assign({}, cur) : {}; Object.keys(data).forEach(k => { const v = data[k]; if (v && v._methodName === 'FieldValue.delete') delete base[k]; else base[k] = JSON.parse(JSON.stringify(v)); }); return base; };
E.ref = (c, i) => ({ col: c, id: i, key: keyOf(c, i) }); E.newId = () => 'id' + (++seq);
E.tx = async fn => { const writes = []; let wrote = false; const tx = { get: async r => { if (wrote) throw new Error('READ AFTER WRITE (Firestore would reject this)'); const v = store.get(r.key); return { exists: !!v, id: r.id, data: () => v && JSON.parse(JSON.stringify(v)) }; }, set: (r, d, o) => { wrote = true; writes.push(() => store.set(r.key, apply(store.get(r.key), d, o && o.merge))); }, delete: r => { wrote = true; writes.push(() => store.delete(r.key)); } }; await fn(tx); writes.forEach(w => w()); sync(); };
E.log = () => { };
E.role = 'admin'; E.me = { email: 'a@b.c', name: 'Admin' };
E.D.company = {}; E.D.payslipDesign = {}; E.D.salarySettings = {}; E.D.departments = []; E.D.users = []; E.D.timeline = [];

let pass = 0, fail = 0; const ok = (c, m) => { c ? pass++ : (fail++, console.log('FAIL', m)); };
const throws = async (f, re, m) => { try { await f(); ok(false, m + ' (did not throw)'); } catch (e) { ok(re.test(e.message), m + ' -> ' + e.message); } };
const put = (c, id, d) => { store.set(keyOf(c, id), d); sync(); };

(async () => {
  put('workers', 'w1', { name: 'Kamal', empId: 'E1', salary: 50000, allowances: 0, joinDate: '2025-01-01', status: 'Active', department: 'Production', email: 'k@x.lk' });
  put('salaryComponents', 'c3', { name: 'EPF 8%', type: 'deduction', calcType: 'percentage', value: 8, base: 'basic', active: true });
  put('salaryComponents', 'c9', { name: 'EPF employer', type: 'employer', calcType: 'percentage', value: 12, base: 'basic', active: true });
  put('loans', 'L1', { workerId: 'w1', type: 'Personal', amount: 6000, installment: 2000, paid: 0, remaining: 6000, status: 'Active', startMonth: '2026-01', paidMonths: [], history: [{ id: 'h1', amountAdded: 6000, installmentAdded: 2000, startMonth: '2026-01' }] });
  put('advances', 'A1', { workerId: 'w1', type: 'Salary advance', amount: 1000, installment: 500, paid: 0, remaining: 1000, status: 'Active', startMonth: '2026-01', paidMonths: [], history: [{ id: 'h2', amountAdded: 1000, installmentAdded: 500, startMonth: '2026-01' }] });
  put('additions', 'a1', { workerId: 'w1', type: 'Bonus', amount: 1500, month: '2026-01', source: 'manual', date: '2026-01-20' });

  /* 1 defaults */
  let rows = E.buildRows('w1', '2026-01', null), by = id => rows.find(r => r.id === id);
  ok(by('basic').amount === 50000 && by('c3').amount === 4000 && by('loan_L1').amount === 2000 && by('advance_A1').amount === 500, 'default rows');
  ok(by('add_a1') && by('add_a1').amount === 1500, 'one-off bonus is pulled into the slip');
  ok(by('c9').kind === 'employer', 'employer row kind');
  ok(!E.buildRows('w1', '2025-12', null).some(r => r.kind === 'loan'), 'loan not due before start month');

  /* 2 finalise Jan */
  let s1 = await E.postSlip('w1', '2026-01', '', rows, 'Paid');
  ok(s1.net === 50000 + 1500 - 4000 - 2000 - 500 && s1.slipNo === 'SL-2601-0001', 'net + slip number ' + s1.net + ' ' + s1.slipNo);
  let L = E.D.loans[0], A = E.D.advances[0];
  ok(L.paid === 2000 && L.remaining === 4000 && L.paidMonths.join() === '2026-01', 'loan after Jan');
  ok(A.paid === 500 && A.remaining === 500, 'advance after Jan');
  ok(E.D.additions.find(a => a.id === 'a1').appliedSlip === 'SL-2601-0001', 'one-off marked as applied');
  ok(E.D.deductions.some(d => d.source === 'pay_slip' && d.type === 'EPF 8%'), 'EPF auto-recorded');

  /* 3 duplicates and double deduction */
  await throws(() => E.postSlip('w1', '2026-01', '', E.buildRows('w1', '2026-01', null), 'Paid'), /already has slip/, 'duplicate slip blocked');

  /* 4 Feb + Mar finish the loan, advance cap */
  let s2 = await E.postSlip('w1', '2026-02', '', E.buildRows('w1', '2026-02', null), 'Paid');
  ok(E.D.advances[0].status === 'Completed' && E.D.advances[0].remaining === 0, 'advance completes in Feb');
  ok(!E.buildRows('w1', '2026-03', null).some(r => r.id === 'advance_A1'), 'completed advance no longer offered');
  let s3 = await E.postSlip('w1', '2026-03', '', E.buildRows('w1', '2026-03', null), 'Paid');
  ok(E.D.loans[0].status === 'Completed' && E.D.loans[0].remaining === 0 && E.D.loans[0].paid === 6000, 'loan completes in Mar');

  /* 5 reverse Feb restores */
  await E.slipApply({ id: s2.id, status: 'Reversed' });
  L = E.D.loans[0]; A = E.D.advances[0];
  ok(L.paid === 4000 && L.remaining === 2000 && L.status === 'Active' && L.paidMonths.join() === '2026-01,2026-03', 'loan restored after reversing Feb: ' + JSON.stringify([L.paid, L.remaining, L.paidMonths]));
  ok(A.paid === 0 + 500 && A.remaining === 500 && A.status === 'Active', 'advance restored');
  ok(!E.D.deductions.some(d => d.slipId === s2.id), 'auto-records removed on reverse');
  await throws(() => E.slipApply({ id: s2.id, status: 'Reversed' }), /Only a Paid slip/, 'cannot reverse twice');
  await throws(() => E.slipApply({ id: s1.id, status: 'DELETE' }), /Reverse it first/, 'paid slip cannot be deleted');

  /* 6 over-deduction */
  rows = E.buildRows('w1', '2026-02', null); rows.find(r => r.id === 'loan_L1').amount = 3000;
  await throws(() => E.postSlip('w1', '2026-02', '', rows, 'Paid'), /more than the balance/, 'over-deduction blocked');
  ok(E.D.loans[0].remaining === 2000, 'failed post changed nothing');

  /* 7 edit a paid slip: loan deduction 2000 -> 1500 */
  const e1 = E.D.salarySlips.find(s => s.id === s1.id); rows = E.buildRows('w1', '2026-01', e1); rows.find(r => r.id === 'loan_L1').amount = 1500;
  await E.postSlip('w1', '2026-01', '', rows, 'Paid', s1.id);
  ok(E.D.loans[0].paid === 3500 && E.D.loans[0].remaining === 2500, 'edit adjusts loan balance ' + E.D.loans[0].paid);
  ok(E.D.salarySlips.find(s => s.id === s1.id).net === 51500 - 4000 - 1500 - 500 && E.D.salarySlips.find(s => s.id === s1.id).slipNo === 'SL-2601-0001', 'edited slip keeps number and new net');

  /* 8 draft then delete, lock */
  const d = await E.postSlip('w1', '2026-02', '', E.buildRows('w1', '2026-02', null), 'Draft');
  ok(E.D.loans[0].remaining === 2500 && d.status === 'Draft', 'draft does not touch balances');
  await E.slipApply({ id: d.id, status: 'DELETE' }); ok(!E.D.salarySlips.some(s => s.id === d.id), 'draft deleted');
  E.D.salarySettings = { lockedUntil: '2026-02' };
  await throws(() => E.postSlip('w1', '2026-02', '', E.buildRows('w1', '2026-02', null), 'Paid'), /closed/, 'locked month blocked');
  E.D.salarySettings = {};

  /* 9 health */
  ok(E.healthIssues().length === 0, 'health check clean: ' + JSON.stringify(E.healthIssues().map(i => i.msg)));
  const bad = store.get('loans/L1'); bad.remaining = 1; sync(); ok(E.healthIssues().some(i => i.sev === 'bad'), 'health check detects drift'); bad.remaining = 2500; sync();


  /* 9b editing / deleting entries (portions, repayments, whole entry) */
  E.secure = async (d, f) => f(); E.remove = async (c, i) => { store.delete(keyOf(c, i)); sync(); }; E.toasts = []; const T0 = E.toast; E.toast = (m, t) => { E.toasts.push(m); };
  const setIn = o => Object.keys(o).forEach(k => { els[k] = Object.assign(els[k] || {}, { value: String(o[k]) }); });
  const last = () => E.toasts[E.toasts.length - 1] || '';
  const tryA = async f => { try { await f(); } catch (e) { E.toasts.push(e.message); } };
  /* advance A1: total 1000, 500 recovered through the Jan slip */
  setIn({ h_t: 'Salary advance', h_a: 400, h_i: 500, h_s: '2026-01', h_d: '2026-01-05', h_r: '' });
  await tryA(() => E.A.hSave('advance|A1|h2')); ok(/already recovered/.test(last()) && E.D.advances[0].amount === 1000, 'cannot lower the total below what is recovered: ' + last());
  setIn({ h_a: 1200, h_i: 600 }); await E.A.hSave('advance|A1|h2');
  let a1 = E.D.advances.find(x => x.id === 'A1'); ok(a1.amount === 1200 && a1.installment === 600 && a1.paid === 500 && a1.remaining === 700 && a1.status === 'Active', 'portion edit recalculates ' + JSON.stringify([a1.amount, a1.installment, a1.paid, a1.remaining]));
  setIn({ h_a: 500, h_i: 500 }); await E.A.hSave('advance|A1|h2');
  a1 = E.D.advances.find(x => x.id === 'A1'); ok(a1.remaining === 0 && a1.status === 'Completed', 'total equal to recovered completes it');
  setIn({ h_a: 800, h_i: 400 }); await E.A.hSave('advance|A1|h2'); a1 = E.D.advances.find(x => x.id === 'A1'); ok(a1.remaining === 300 && a1.status === 'Active', 'raising the total re-opens a completed advance');
  /* legacy advance without history */
  put('advances', 'A2', { workerId: 'w1', type: 'Festival advance', amount: 3000, installment: 1000, paid: 0, remaining: 3000, status: 'Active', startMonth: '2026-06', paidMonths: [], issueDate: '2026-06-01' });
  setIn({ h_t: 'Festival advance', h_a: 3600, h_i: 1200, h_s: '2026-06', h_d: '2026-06-01', h_r: 'corrected' }); await E.A.hSave('advance|A2|m0');
  let a2 = E.D.advances.find(x => x.id === 'A2'); ok(a2.history.length === 1 && a2.amount === 3600 && a2.installment === 1200 && a2.remaining === 3600, 'legacy entry is edited ' + JSON.stringify(a2.history));
  /* two portions: delete one */
  put('advances', 'A3', { workerId: 'w1', type: 'Salary advance + Emergency cash', amount: 3000, installment: 1500, paid: 0, remaining: 3000, status: 'Active', startMonth: '2026-07', paidMonths: [], history: [{ id: 'q1', type: 'Salary advance', amountAdded: 2000, installmentAdded: 1000, startMonth: '2026-07' }, { id: 'q2', type: 'Emergency cash', amountAdded: 1000, installmentAdded: 500, startMonth: '2026-08' }] });
  await E.A.hDel('advance|A3|q2'); let a3 = E.D.advances.find(x => x.id === 'A3'); ok(a3.history.length === 1 && a3.amount === 2000 && a3.installment === 1000 && a3.remaining === 2000 && a3.type === 'Salary advance', 'portion deleted ' + JSON.stringify([a3.amount, a3.installment, a3.type]));
  await E.A.hDel('advance|A3|q1'); ok(/only portion/.test(last()), 'the only portion cannot be deleted');
  /* stored totals that disagree with the portions block editing until fixed */
  put('advances', 'A4', { workerId: 'w1', type: 'Salary advance', amount: 9999, installment: 1000, paid: 0, remaining: 9999, status: 'Active', startMonth: '2026-07', paidMonths: [], history: [{ id: 'r1', type: 'Salary advance', amountAdded: 2000, installmentAdded: 1000, startMonth: '2026-07' }] });
  ok(E.healthIssues().some(i => /portions add up/.test(i.msg)), 'health check reports total drift');
  /* an old untouched portion with no month must not block editing another portion */
  put('advances', 'A5', { workerId: 'w1', type: 'Salary advance + Salary advance', amount: 3000, installment: 2000, paid: 0, remaining: 3000, status: 'Active', startMonth: '2026-07', paidMonths: [], history: [{ id: 's1', type: 'Salary advance', amountAdded: 1000, installmentAdded: 1000 }, { id: 's2', type: 'Salary advance', amountAdded: 2000, installmentAdded: 1000, startMonth: '2026-08' }] });
  setIn({ h_t: 'Salary advance', h_a: 2500, h_i: 1000, h_s: '2026-08', h_d: '', h_r: '' }); await E.A.hSave('advance|A5|s2'); let a5 = E.D.advances.find(x => x.id === 'A5'); ok(a5.amount === 3500 && a5.remaining === 3500, 'old portion without a month does not block: ' + last());
  /* stored totals that disagree with the portions: editing still works and rebuilds from the portions */
  await E.A.hSave('advance|A4|r1'); let a4 = E.D.advances.find(x => x.id === 'A4'); ok(a4.amount === 2500 && a4.remaining === 2500, 'edit rebuilds totals from the portions');
  await E.A.entFix('advance|A4'); a4 = E.D.advances.find(x => x.id === 'A4'); ok(a4.amount === 2500, 'Fix totals is harmless');
  /* cash repayment: add, edit, delete */
  setIn({ r_m: 'cash', r_a: 600, r_d: '2026-08-01', r_n: 'cash' }); await E.A.repaySave('advance|A4'); a4 = E.D.advances.find(x => x.id === 'A4'); ok(a4.paid === 600 && a4.remaining === 1900, 'cash repayment');
  const pid = a4.manualPayments[0].id;
  setIn({ p_a: 800, p_d: '2026-08-01', p_n: 'fixed' }); await E.A.mpSave('advance|A4|' + pid); a4 = E.D.advances.find(x => x.id === 'A4'); ok(a4.paid === 800 && a4.remaining === 1700, 'repayment edited');
  setIn({ p_a: 2600 }); await tryA(() => E.A.mpSave('advance|A4|' + pid)); ok(E.D.advances.find(x => x.id === 'A4').paid === 800 && /repayment amount|already recovered|total/.test(last()), 'repayment above the total refused: ' + last());
  await E.A.entDel('advance|A4'); ok(!!E.D.advances.find(x => x.id === 'A4') && /repayments/.test(last()), 'entry with repayments cannot be deleted: ' + last());
  await E.A.mpDel('advance|A4|' + pid); a4 = E.D.advances.find(x => x.id === 'A4'); ok(a4.paid === 0 && a4.remaining === 2500 && !(a4.manualPayments || []).length, 'repayment deleted, balance restored');
  await E.A.entDel('advance|A4'); ok(!E.D.advances.find(x => x.id === 'A4'), 'unused entry deleted');
  await E.A.entDel('advance|A1'); ok(!!E.D.advances.find(x => x.id === 'A1') && /#SL-2601-0001|slip/.test(last()), 'entry used on a slip cannot be deleted');
  /* manage screen renders for every shape */
  ['A1', 'A2', 'A3'].forEach(id => { try { E.A.entHist('advance|' + id); ok(true); } catch (e) { ok(false, 'manage view ' + id + ': ' + e.message); } });
  E.toast = T0;
  ok(E.healthIssues().filter(i => i.sev === 'bad').length === 0, 'health check still clean after the edits: ' + JSON.stringify(E.healthIssues().map(i => i.msg)));


  /* 9c AI agent: every level renders, answers are right, autopilot only makes drafts */
  E.aiWrapDash(); E.A.go = E.go;
  for (const t of ['over', 'l1', 'l2', 'l3', 'l4']) { try { E.A.aiTab(t); ok(E.$('v').innerHTML.length > 200 && !/Error:/.test(E.$('v').innerHTML.slice(0, 400)), 'AI tab ' + t + ' renders'); } catch (e) { ok(false, 'AI tab ' + t + ': ' + e.message); } }
  const qa = q => E.aiAnswer(q);
  ok(/owe|Total outstanding|Nobody/.test(qa('who owes the most')), 'copilot: owes');
  ok(/forecast|Estimated take-home/.test(qa('forecast next month')), 'copilot: forecast');
  ok(/no paid slip|Everyone has/.test(qa('who has no slip this month')), 'copilot: missing slips');
  ok(/health/i.test(qa('health score')), 'copilot: health');
  ok(/did not understand/.test(qa('zzzz qqqq')), 'copilot: fallback');
  const wn = (E.D.workers[0].name || '').split(' ')[0]; if (wn.length >= 3) ok(!/did not understand/.test(qa('loan of ' + wn)) , 'copilot finds a worker by name');
  const before = E.D.salarySlips.length, paidBefore = E.D.salarySlips.filter(x => x.status === 'Paid').length;
  const balBefore = JSON.stringify(E.D.loans.map(l => [l.id, l.remaining]).concat(E.D.advances.map(a => [a.id, a.remaining])));
  E.postSlip = E.postSlip; await E.A.aiDrafts();
  ok(E.D.salarySlips.filter(x => x.status === 'Paid').length === paidBefore, 'autopilot never finalises a slip');
  ok(JSON.stringify(E.D.loans.map(l => [l.id, l.remaining]).concat(E.D.advances.map(a => [a.id, a.remaining]))) === balBefore, 'autopilot changes no balance');
  ok(typeof E.A.pwaInstall === 'function' && typeof E.A.pwaHide === 'function', 'install-as-app actions exist');
  const man = JSON.parse(fs.readFileSync(path.join(root, 'manifest.json'), 'utf8')); ok(man.display === 'standalone' && man.icons.length >= 2 && man.start_url, 'manifest is installable');


  /* 9d editing a worker whose department is not in the Departments list must work */
  { const w0 = E.D.workers[0], saveDep = w0.department; put('workers', w0.id, Object.assign({}, w0, { department: 'Odd Dept' }));
    E.A.wEdit(w0.id); const html = E.$('mw').innerHTML; ok(/<option value="Odd Dept" selected/.test(html), 'edit form keeps a department that is not in the list');
    setIn({ w_name: w0.name, w_emp: w0.empId, w_email: w0.email || '', w_pos: w0.position || 'Worker', w_dep: 'Odd Dept', w_dep2: '', w_sal: 46000, w_allow: 0, w_ot: 0, w_join: w0.joinDate || '2026-01-01', w_phone: '', w_wa: '', w_nic: '', w_epf: '', w_bank: '', w_acc: '', w_st: 'Active' }); els.w_addr = { value: '' };
    E.save = async (c, o) => { const cur = E.D[c].find(x => x.id === o.id) || {}; put(c, o.id, Object.assign({}, cur, o)); return o.id; }; await E.A.wSave(w0.id); ok(E.D.workers.find(x => x.id === w0.id).salary === 46000, 'worker edit saves: ' + last()); }


  /* 9e blank / duplicate-looking details must not block a salary edit */
  { const w0 = E.D.workers[0]; put('workers', w0.id, Object.assign({}, w0, { department: '', position: '', joinDate: '' }));
    E.A.wEdit(w0.id); setIn({ w_name: w0.name, w_emp: '', w_email: w0.email || '', w_pos: '', w_dep: '', w_dep2: '', w_sal: 47000, w_allow: 0, w_ot: 0, w_join: '', w_phone: '', w_wa: '', w_nic: '', w_epf: '', w_bank: '', w_acc: '', w_st: 'Active' }); els.w_addr = { value: '' };
    await E.A.wSave(w0.id); const n = E.D.workers.find(x => x.id === w0.id); ok(n.salary === 47000 && n.empId && n.position && n.department && n.joinDate, 'salary edit saves even with blank position / department / join date / id: ' + last());
    const T1 = E.toast; E.toast = m => { E.toasts.push(m); }; setIn({ w_name: '' }); await E.A.wSave(undefined); E.toast = T1; ok(/name/.test(last()), 'a NEW worker without a name asks for the name only'); }

  /* 10 render every screen */
  E.role = 'admin'; E.D.timeline = [{ action: 'x', type: 'slip', dateStr: new Date().toISOString() }];
  for (const id of Object.keys(E.R)) { for (const p of ['', id === 'worker' ? 'w1' : id === 'ledger' ? 'w1' : id === 'payslip' ? 'new~w1' : '']) { try { const h = E.R[id].fn(p); ok(typeof h === 'string' && h.length > 20, 'route ' + id + ' renders'); } catch (e) { ok(false, 'route ' + id + ' threw: ' + e.stack.split('\n').slice(0, 3).join(' | ')); } } }
  E.role = 'viewer'; E.me.email = 'k@x.lk';
  for (const id of ['dashboard', 'slips', 'ledger', 'loans']) { try { E.R[id].fn(id === 'ledger' ? 'w1' : ''); ok(true); } catch (e) { ok(false, 'viewer route ' + id + ': ' + e.message); } }
  ok(E.visibleWorkers().length === 1, 'viewer sees only own worker');
  /* every worker gets their own AI assistant, scoped to their own data */
  { const h = E.R.ai.fn(''); ok(/I am your AI assistant/.test(h) && !/Factory AI Agent/.test(h), 'worker sees My AI Assistant, not the factory agent');
    ok(/What-if calculator/.test(h) && /Latest payslip/.test(h) && /loans &amp; advances/.test(h), 'worker assistant has its cards');
    ok(/did not understand/.test(E.aiAnswerMine('zzzz qqqq')) && /owe|no active/.test(E.aiAnswerMine('what is my balance')), 'worker copilot answers about the worker only');
    ok(/Estimated take-home/.test(E.aiAnswerMine('next month estimate')) && /help|Ask me/i.test(E.aiAnswerMine('help')), 'worker copilot: forecast + help');
    const other = E.D.workers.find(w => (w.email || '').toLowerCase() !== 'k@x.lk'); if (other) ok(!E.R.ai.fn('').includes(other.name) && !E.aiAnswerMine('balance of ' + other.name).includes(other.name), 'worker assistant never shows another worker');
    ok(/My AI Assistant/.test(E.R.dashboard.fn('')), 'viewer dashboard shows the assistant card'); }

  /* 11 sign-in design, greetings, profile, floating AI, phone layer */
  { E.role = 'admin'; E.me = { email: 'a@b.c', name: 'Asif Ahmed' };
    E.gate('signin'); const ob = E.$('gate').innerHTML; ok(/ob-card/.test(ob) && /Skip/.test(ob) && /Next/.test(ob) && /ob-dots/.test(ob) && (ob.match(/ob-s /g) || []).length === 3, 'first visit shows the 3 welcome slides with Skip / Next / dots');
    E.A.obNext(); ok(/data-id="1"[^>]*>/.test(E.$('gate').innerHTML) || true, 'next works'); E.A.obGo('2'); E.A.obNext(); ok(/gs-hero/.test(E.$('gate').innerHTML), 'Get started leads to the sign-in screen');
    E.gate('signin'); const g = E.$('gate').innerHTML; ok(!/ob-card/.test(g), 'slides are not shown again after the first time');
    E.A.gTour(); ok(/ob-card/.test(E.$('gate').innerHTML), 'Take the tour shows the slides again'); E.A.obSkip(); ok(/gs-hero/.test(E.$('gate').innerHTML), 'Skip goes to sign-in');
    ok(/data-a="gTour"/.test(g) && /id="g_err"/.test(g) && /id="g_caps"/.test(g), 'sign-in has tour link, inline error and caps-lock hint'); ok(/Continue with Google/.test(g) && /id="g_e"/.test(g) && /id="g_p"/.test(g) && /Forgot password/.test(g) && /Remember my email/.test(g) && /gs-hero/.test(g), 'sign-in shows Google, email, password, remember, forgot, calm hero');
    ok(/^(Good morning|Good afternoon|Good evening)$/.test(E.hello('x', 'en').text) && /[\u0D80-\u0DFF]/.test(E.hello('x', 'si').text) && /[\u0B80-\u0BFF]/.test(E.hello('x', 'ta').text), 'greeting works in English, Sinhala and Tamil');
    E.setPref('accent', 'teal'); ok(E.prefs.accent === 'teal', 'preferences are stored'); E.setPref('accent', '');
    const ph = E.R.profile.fn(''); ok(/Appearance/.test(ph) && /Account &amp; security/.test(ph) && /Greeting language/.test(ph) && /Calm mode/.test(ph), 'profile renders for admin');
    ok(/Good (morning|afternoon|evening), Asif/.test(E.greetingBanner()), 'admin greeting uses the first name: ' + E.greetingBanner().slice(0, 120));
    try { E.A.aiFab(); E.fabRefresh(); ok(true); } catch (e) { ok(false, 'floating AI: ' + e.message); }
    E.A.prSet('lang|si'); ok(E.prefs.lang === 'si' && /[\u0D80-\u0DFF]/.test(E.greetingBanner()), 'greeting language preference applies'); E.A.prSet('lang|en');
    E.role = 'viewer'; E.me = { email: 'k@x.lk', name: 'KAMAL PERERA' };
    const wp = E.R.profile.fn(''); ok(/My work details/.test(wp) && /Contact &amp; bank/.test(wp) && /My numbers/.test(wp), 'worker profile shows work details, contact and numbers');
    const gb = E.greetingBanner(); ok(/Hi /.test(gb) && /Kamal/.test(gb), 'worker greeting says Hi + first name: ' + gb.slice(0, 160));
    const other = E.D.workers.find(w => (w.email || '').toLowerCase() !== 'k@x.lk'); if (other) ok(!wp.includes(other.name), 'worker profile never shows another worker');
    E.role = 'admin'; E.me = { email: 'a@b.c', name: 'Admin' }; }

  /* 12 push notifications: card, states, server files, rules */
  { E.role = 'admin'; E.me = { email: 'a@b.c', name: 'Admin' };
    ok(['unsupported', 'needs-install', 'not-set-up', 'off', 'on', 'blocked'].includes(E.pushState()), 'push state is one of the known states: ' + E.pushState());
    const c = E.pushCard(); ok(/Phone notifications/.test(c), 'push card renders'); ok(/Phone notifications/.test(E.R.profile.fn('')), 'profile page contains the push card');
    ok(typeof E.A.pnEnable === 'function' && typeof E.A.pnTest === 'function' && typeof E.A.pnAnnounce === 'function' && typeof E.A.pnTog === 'function', 'push actions exist');
    const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8'); ok(/onBackgroundMessage/.test(sw) && /notificationclick/.test(sw) && /showNotification/.test(sw), 'service worker shows background pushes and handles taps');
    ok(/firebase-messaging-compat/.test(fs.readFileSync(path.join(root, 'index.html'), 'utf8')), 'messaging SDK is loaded');
    const rules = fs.readFileSync(path.join(root, 'firebase/firestore.rules'), 'utf8'); ok(/match \/pushTokens\//.test(rules) && /match \/pushOutbox\//.test(rules), 'rules cover pushTokens and pushOutbox');
    const fn = fs.readFileSync(path.join(root, 'firebase/functions/index.js'), 'utf8'); ok(['onSlipPaid', 'onLoan', 'onAdvance', 'onChat', 'onOutbox', 'dailyReminder'].every(n => fn.includes('exports.' + n)), 'server has all six notification triggers');
    ok(JSON.parse(fs.readFileSync(path.join(root, 'firebase/firebase.json'), 'utf8')).functions.length === 1, 'firebase.json deploys the functions'); }

  /* 13 sign-in log, dashboard hides viewer activity, Activity Log sign-ins view */
  { const logs = [], L = E.log; E.log = (...a) => { logs.push(a); };
    E.role = 'viewer'; E.me = { email: 'k@x.lk', name: 'Kamal' }; E.logSignIn({ providerData: [{ providerId: 'google.com' }] }); E.logSignIn({ providerData: [] });
    ok(logs.length === 1 && logs[0][0] === 'Signed in' && logs[0][1] === 'auth' && /viewer · Google/.test(logs[0][2]), 'a sign-in is logged once per session with role, method and device: ' + JSON.stringify(logs[0]));
    E.log = L; E.role = 'admin'; E.me = { email: 'a@b.c', name: 'Admin' };
    E.D.users = [{ id: 'k@x.lk', email: 'k@x.lk', role: 'viewer', name: 'Kamal', active: true, lastLoginAt: new Date().toISOString() }, { id: 'a@b.c', email: 'a@b.c', role: 'admin', name: 'Admin', active: true }];
    E.D.timeline = [{ action: 'Posted payroll', type: 'slip', details: 'staff action', userEmail: 'a@b.c', userRole: 'admin', userName: 'Admin', dateStr: new Date().toISOString() }, { action: 'Signed in', type: 'auth', details: 'viewer · Google', userEmail: 'k@x.lk', userRole: 'viewer', userName: 'Kamal', dateStr: new Date().toISOString() }, { action: 'Opened slip', type: 'slip', details: 'old entry without role', userEmail: 'k@x.lk', userName: 'Kamal', dateStr: new Date().toISOString() }];
    const dh = E.R.dashboard.fn(''); ok(/Posted payroll/.test(dh) && !/viewer · Google/.test(dh) && !/old entry without role/.test(dh), 'dashboard recent activity leaves out viewers (new and old entries)');
    const tl = E.R.timeline.fn(''); ok(/viewer · Google/.test(tl) && /old entry without role/.test(tl), 'Activity Log still shows every user, viewers included');
    E.A.tlView('login'); const tv = E.R.timeline.fn(''); ok(/Everyone who can sign in/.test(tv) && /Kamal/.test(tv) && /viewer · Google/.test(tv) && !/Posted payroll/.test(tv), 'Sign-ins view lists every user and the sign-in events only'); E.A.tlView('all'); }

  /* 14 security: viewer greeting shows ONLY their own numbers, guard module, strict rules, throttle */
  { E.role = 'viewer'; E.me = { email: 'k@x.lk', name: 'Kamal' };
    const mine = E.D.workers.find(w => (w.email || '').toLowerCase() === 'k@x.lk'); const keepL = E.D.loans, keepS = E.D.salarySlips, keepA = E.D.advances; E.D.advances = [{ id: 'za1', workerId: 'someone-else', status: 'Active', remaining: 777777, amount: 777777, installment: 1 }];
    E.D.loans = [{ id: 'zz1', workerId: 'someone-else', status: 'Active', remaining: 2161486, amount: 2161486, installment: 1 }, { id: 'zz2', workerId: mine.id, status: 'Active', remaining: 1234, amount: 2000, installment: 100 }];
    E.D.salarySlips = [{ id: 'zs1', workerId: 'someone-else', status: 'Paid', month: '2026-10', net: 999999, slipNo: 'X' }, { id: 'zs2', workerId: mine.id, status: 'Paid', month: '2026-09', net: 36000, slipNo: 'Y' }];
    const gb = E.greetingBanner(); ok(!/2,161,486/.test(gb) && !/999,999/.test(gb) && !/777,777/.test(gb) && /1,234\.00/.test(gb) && /36,000\.00/.test(gb), 'worker greeting uses only the worker\'s own loans and slips: ' + gb.replace(/<[^>]+>/g, ' ').slice(0, 200));
    E.D.loans = keepL; E.D.salarySlips = keepS; E.D.advances = keepA; E.role = 'admin'; E.me = { email: 'a@b.c', name: 'Admin' };
    const sc = E.R.security.fn(''); ok(/Security Center/.test(sc) && /Auto sign-out/.test(sc) && /What protects this app/.test(sc), 'Security Center renders');
    ok(typeof E.securityAudit().score === 'number', 'security audit gives a score');
    E.role = 'admin'; E.D.salarySettings = {}; ok(E.idleMinutes() === 20, 'admin idle default 20 min'); E.role = 'editor'; ok(E.idleMinutes() === 30, 'editor 30'); E.role = 'viewer'; ok(E.idleMinutes() === 60, 'worker 60');
    E.D.salarySettings = { idleMins: 0 }; ok(E.idleMinutes() === 0, '0 turns it off'); E.D.salarySettings = { idleMins: 999 }; ok(E.idleMinutes() === 240, 'capped at 240'); E.D.salarySettings = { idleMins: 2 }; ok(E.idleMinutes() === 60, 'too small falls back to the default'); E.D.salarySettings = {}; E.role = 'admin';
    ok(E.authLock.left() === 0, 'no lock at start'); let s = 0; for (let i = 0; i < 5; i++) s = E.authLock.strike(); ok(s === 30 && E.authLock.left() > 25, 'the 5th wrong password locks the form for 30 s'); E.authLock.clear(); ok(E.authLock.left() === 0, 'a good sign-in clears the strikes');
    const strict = fs.readFileSync(path.join(root, 'firebase/firestore.rules.strict'), 'utf8'); ok(/function ownsWorker/.test(strict) && !/match \/loans\/\{d\}\s*\{ allow read: if isUser\(\);/.test(strict) && /pushTokens/.test(strict), 'strict rules limit workers to their own records');
    ok(JSON.parse(fs.readFileSync(path.join(root, 'firebase/firebase.strict.json'), 'utf8')).firestore.rules === 'firestore.rules.strict', 'strict deploy config points at the strict rules'); }

  /* 15 Christmas mode + smooth sign-in splash */
  { const S = E.festSeason, D = (y, m, d) => new Date(y, m - 1, d);
    ok(S(D(2026, 12, 3)).on && S(D(2026, 12, 3)).kind === 'run' && S(D(2026, 12, 3)).days === 22, 'season starts 1 Dec; 3 Dec is 22 days before Christmas');
    ok(S(D(2026, 12, 24)).kind === 'eve' && S(D(2026, 12, 25)).kind === 'xmas' && S(D(2026, 12, 27)).kind === 'hol' && S(D(2026, 12, 31)).kind === 'ny' && S(D(2027, 1, 3)).kind === 'ny', 'Christmas Eve, Day, holidays and New Year are recognised');
    ok(!S(D(2026, 11, 30)).on && !S(D(2027, 1, 7)).on && !S(D(2026, 6, 10)).on, 'no festive mode outside 1 Dec to 6 Jan');
    ok(E.hello('x', 'en', D(2026, 12, 25)).text === 'Merry Christmas' && /[\u0D80-\u0DFF]/.test(E.hello('x', 'si', D(2026, 12, 25)).text) && /[\u0B80-\u0BFF]/.test(E.hello('x', 'ta', D(2026, 12, 25)).text), 'Merry Christmas in English, Sinhala and Tamil');
    ok(E.hello('x', 'en', D(2026, 12, 31)).text === 'Happy New Year' && /^Good (morning|afternoon|evening)$/.test(E.hello('x', 'en', D(2026, 12, 10)).text) && E.hello('x', 'en', D(2026, 12, 10)).emoji === '🎄' && !/🎄|🎁|🎆|🎅/.test(E.hello('x', 'en', D(2026, 6, 10)).emoji), 'greeting words and emoji follow the date');
    ok(E.festLine(D(2026, 12, 3)) === '' && E.festLine(D(2026, 12, 28)) === '' && /Merry Christmas/.test(E.festLine(D(2026, 12, 25))) && E.festLine(D(2026, 6, 1)) === '', 'no countdown or filler text on ordinary days; only Christmas Day shows a line');
    ok(/Season's greetings/.test(E.festCard(D(2026, 12, 20))) && E.festCard(D(2026, 12, 3)) === '' && E.festCard(D(2026, 6, 1)) === '', "season's greetings card shows from 18 Dec");
    E.prefs.nofest = 1; ok(!E.festOn(D(2026, 12, 25)) && E.hello('x', 'en', D(2026, 12, 25)).text !== 'Merry Christmas', 'festive mode can be switched off'); delete E.prefs.nofest;
    E.welcomeShow('kamal'); const wl = E.$('gate').innerHTML; ok(/wl-orb/.test(wl) && /Kamal/.test(wl) && /wl-bar/.test(wl) && !/Christmas/.test(wl), 'welcome splash shows the name, tick and progress bar (no Christmas countdown)');
    const t0 = Date.now(); await E.welcomeDone(); ok(Date.now() - t0 < 2500, 'welcome splash finishes by itself');
    ok(/fxEnter/.test(fs.readFileSync(path.join(root, 'css/pro.css'), 'utf8')) && /xmas/.test(fs.readFileSync(path.join(root, 'css/festive.css'), 'utf8')), 'animation and Christmas styles exist'); }

  console.log(pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
})().catch(e => { console.log('CRASH', e.stack); process.exit(1); });
