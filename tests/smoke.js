/* run:  node tests/smoke.js
   Loads the real app scripts into a fake browser + fake in-memory Firestore, then drives the payroll transaction logic
   (finalise, duplicate, over-deduction, edit, reverse, lock, delete, health check) and renders every screen once. */
const fs = require('fs'), vm = require('vm'), path = require('path');
const root = path.join(__dirname, '..');
const el = () => { const e = { style: {}, classList: { add() { }, remove() { }, toggle() { }, contains() { return false; } }, dataset: {}, innerHTML: '', textContent: '', value: '', children: [], appendChild() { }, insertBefore() { }, addEventListener() { }, setAttribute() { }, querySelectorAll() { return []; }, querySelector() { return el(); }, closest() { return null; }, contains() { return false; }, focus() { }, remove() { }, nextElementSibling: null }; return e; };
const els = {}; const doc = { getElementById: id => els[id] || (els[id] = el()), addEventListener() { }, querySelector: () => el(), querySelectorAll: () => [], createElement: () => el(), body: el(), documentElement: { dataset: {} }, title: '', activeElement: null, hasFocus: () => true, hidden: false, styleSheets: [] };
const store = new Map(); let seq = 0;
const FV = { delete: () => ({ _methodName: 'FieldValue.delete' }), serverTimestamp: () => ({ _methodName: 'serverTimestamp' }) };
const ctx = { console, setTimeout, clearTimeout, setInterval() { }, Date, Math, JSON, Promise, Object, Array, Set, Map, Number, String, parseFloat, parseInt, isNaN, isFinite, Error, RegExp, Intl, encodeURIComponent, decodeURIComponent,
  document: doc, localStorage: { getItem: () => null, setItem() { } }, navigator: { onLine: true }, location: { hash: '', protocol: 'https:' }, addEventListener() { }, scrollTo() { }, scrollY: 0, alert() { }, confirm: () => true, prompt: () => '', firebase: { firestore: { FieldValue: FV } }, crypto: { subtle: {} }, TextEncoder, Notification: undefined, URL, Blob };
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

  /* 10 render every screen */
  E.role = 'admin'; E.D.timeline = [{ action: 'x', type: 'slip', dateStr: new Date().toISOString() }];
  for (const id of Object.keys(E.R)) { for (const p of ['', id === 'worker' ? 'w1' : id === 'ledger' ? 'w1' : id === 'payslip' ? 'new~w1' : '']) { try { const h = E.R[id].fn(p); ok(typeof h === 'string' && h.length > 20, 'route ' + id + ' renders'); } catch (e) { ok(false, 'route ' + id + ' threw: ' + e.stack.split('\n').slice(0, 3).join(' | ')); } } }
  E.role = 'viewer'; E.me.email = 'k@x.lk';
  for (const id of ['dashboard', 'slips', 'ledger', 'loans']) { try { E.R[id].fn(id === 'ledger' ? 'w1' : ''); ok(true); } catch (e) { ok(false, 'viewer route ' + id + ': ' + e.message); } }
  ok(E.visibleWorkers().length === 1, 'viewer sees only own worker');

  console.log(pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
})().catch(e => { console.log('CRASH', e.stack); process.exit(1); });
