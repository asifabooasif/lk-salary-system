const fs = require('fs'), vm = require('vm'), path = require('path'); const root = path.join(__dirname, '..'); let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };
const calls = [];
const snap = docs => ({ docs: docs.map(d => ({ id: d.id, data: () => d })), metadata: { fromCache: false, hasPendingWrites: false }, size: docs.length, empty: !docs.length, exists: false });
const DB = { workers: [{ id: 'w1', email: 'k@x.lk', name: 'K' }, { id: 'w2', email: 'o@x.lk', name: 'O' }], loans: [{ id: 'l1', workerId: 'w1' }, { id: 'l2', workerId: 'w2' }], salarySlips: [{ id: 's1', workerId: 'w1' }, { id: 's2', workerId: 'w2' }] };
const mkQ = (name, filters) => ({ where(f, op, v) { return mkQ(name, filters.concat([[f, op, v]])); }, orderBy() { return this; }, limit() { return this; }, doc() { return { onSnapshot(a, b) { const cb = typeof a === 'function' ? a : b; cb({ exists: false, data: () => ({}), metadata: { fromCache: false, hasPendingWrites: false } }); return () => { }; }, set() { return Promise.resolve(); }, get: () => Promise.resolve({ exists: false }) }; },
  onSnapshot(opt, cb) { if (typeof opt === 'function') cb = opt; calls.push(name + ' ' + JSON.stringify(filters)); let rows = (DB[name] || []).filter(d => filters.every(([f, op, v]) => op === '==' ? d[f] === v : op === 'in' ? v.includes(d[f]) : true)); setTimeout(() => cb(snap(rows)), 0); return () => { }; } });
const fb = () => ({ apps: [1], initializeApp() { }, auth: Object.assign(() => ({ onAuthStateChanged() { }, getRedirectResult: () => Promise.resolve() }), { GoogleAuthProvider: function () { } }), firestore: Object.assign(() => ({ collection: n => mkQ(n, []), enablePersistence: () => Promise.resolve(), settings() { }, batch() { } }), { FieldValue: { serverTimestamp: () => 0 }, CACHE_SIZE_UNLIMITED: 0 }) });
const ctx = { console, setTimeout, clearTimeout, setInterval, clearInterval, Date, Math, JSON, Promise, Set, Map, Object, Array, String, Number, isFinite, parseFloat, parseInt, firebase: fb(), localStorage: { getItem: () => null, setItem() { }, removeItem() { } }, navigator: { onLine: true }, location: { hash: '', protocol: 'https:' }, addEventListener() { }, document: { getElementById: () => null, addEventListener() { }, createElement: () => ({ style: {}, classList: { add() { } } }), body: { appendChild() { } }, documentElement: { dataset: {} } } };
ctx.window = ctx; vm.createContext(ctx);
['js/core/config.js', 'js/core/utils.js', 'js/core/store.js'].forEach(f => vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), ctx, { filename: f }));
const E = ctx.ERP; E.fsInit(); E.toast = () => { }; E.changed = () => { };
(async () => {
  E.role = 'viewer'; E.me = { email: 'K@x.lk' }; await E.startData(); await new Promise(r => setTimeout(r, 30));
  const q = calls.filter(c => /^(workers|loans|advances|salarySlips|attendance|additions|deductions) /.test(c));
  ok(q.every(c => /"email","==","k@x.lk"|"workerId","==","w1"/.test(c)) && q.length === 7, 'every viewer query is limited to their own e-mail / workerId: ' + q.join(' | '));
  ok(E.D.workers.length === 1 && E.D.workers[0].id === 'w1' && E.D.loans.length === 1 && E.D.loans[0].id === 'l1' && E.D.salarySlips.length === 1 && E.D.salarySlips[0].id === 's1', 'a worker receives only their own records');
  ok(JSON.stringify(E.D.emailSettings) === '{}' && !calls.some(c => /timeline/.test(c)), 'a worker does not load e-mail settings or the activity log');
  E.stopData(); calls.length = 0; E.role = 'admin'; await E.startData(); await new Promise(r => setTimeout(r, 30));
  ok(E.D.workers.length === 2 && E.D.loans.length === 2 && E.D.salarySlips.length === 2 && calls.filter(c => /^(workers|loans|salarySlips) /.test(c)).every(c => /\[\]$/.test(c)), 'admins still load everything');
  console.log(pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
})().catch(e => { console.log('FAIL', e.stack); process.exit(1); });
