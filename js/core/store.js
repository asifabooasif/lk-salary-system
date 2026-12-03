/* Firestore data layer.
   - Every collection in E.cfg.cols is kept LIVE in E.D.<name> (array of {id,...}) with real-time listeners, so two phones / two offices always see the same balances.
   - Settings documents (<collection>/config) are kept live in E.D.<name> (object).
   - Offline: Firestore persistence keeps a local copy and syncs when the connection returns.
   - Writes that touch several documents (pay slip + loans + advances) ALWAYS go through E.tx() so they are all-or-nothing. */
(E => {
  let fs = null, auth = null; const unsubs = [];
  const pendingWrites = new Set();

  const clean = o => {
    if (o === null || o === undefined) return null;
    if (typeof o === 'number') return isNaN(o) || !isFinite(o) ? 0 : o;
    if (typeof o !== 'object') return o;
    if (o instanceof Date || (o && typeof o.toDate === 'function') || (o && o._methodName)) return o; /* Timestamps / FieldValues pass through */
    if (Array.isArray(o)) return o.map(clean).filter(x => x !== undefined);
    const r = {}; Object.keys(o).forEach(k => { if (o[k] !== undefined) r[k] = clean(o[k]); }); return r;
  };
  E.clean = clean;

  E.fsInit = () => {
    if (!firebase.apps.length) firebase.initializeApp(E.cfg.firebase);
    auth = firebase.auth(); fs = firebase.firestore();
    try { fs.settings({ experimentalAutoDetectLongPolling: true, merge: true }); } catch (e) { /* already configured */ }
    fs.enablePersistence({ synchronizeTabs: true }).catch(() => { /* private mode or another tab: still works online */ });
    E.fs = fs; E.auth = auth;
  };

  /* ---------- roles ---------- */
  const RANK = { admin: 3, editor: 2, viewer: 1 };
  E.can = r => (RANK[E.role] || 0) >= (RANK[r] || 99);
  E.need = r => { if (!E.can(r)) throw new Error('Permission denied: ' + r + ' access is required'); };
  E.who = () => E.me.name || E.me.email || 'System';

  /* ---------- settings with defaults ---------- */
  const DEF = { workDays: 26, otMult: 1.5, epfEmp: 8, epfCo: 12, etf: 3, attDeduct: true, lockedUntil: '', autoEmail: true, payDay: 0 };
  E.setting = k => { const s = E.D.salarySettings || {}; return k in s ? s[k] : DEF[k]; };
  E.locked = month => { const l = E.setting('lockedUntil'); return !!l && !!month && month <= l; };

  /* ---------- live data ---------- */
  E.changed = col => { if (E.refresh) E.refresh(); };
  const track = (key, snap) => { snap.metadata.hasPendingWrites ? pendingWrites.add(key) : pendingWrites.delete(key); const s = E.$('syn'); if (s) s.textContent = !navigator.onLine ? 'Offline' : pendingWrites.size ? 'Saving…' : ''; };

  /* Live data. Admins / editors listen to whole collections. A WORKER (viewer) only ever asks for their own records:
     their worker profile (by e-mail) and, per profile, the loans / advances / slips / attendance / one-offs with that workerId.
     Those are exactly the queries the strict security rules (firebase/firestore.rules.strict) allow, so colleagues' pay never reaches a worker's phone. */
  const PERSONAL = ['additions', 'deductions', 'loans', 'advances', 'salarySlips', 'attendance'];
  E.personalCols = PERSONAL;
  E.startData = () => new Promise(resolve => {
    const staff = E.can('editor'), mailL = String((E.me && E.me.email) || '').toLowerCase();
    const cfgDocs = E.cfg.cfgDocs.filter(c => staff || c !== 'emailSettings');
    const wait = new Set(E.cfg.cols.filter(c => staff || !PERSONAL.includes(c)).concat(cfgDocs, ['users']).concat(staff ? [] : ['personal']));
    let left = wait.size; const seen = new Set();
    const first = k => { if (wait.has(k) && !seen.has(k)) { seen.add(k); if (--left === 0) resolve(); } };
    const bad = (k, err) => { console.error('Listener', k, err); if (err && err.code === 'permission-denied') E.toast('No permission to read ' + k, 'error'); first(k); };
    const docs = s => s.docs.map(d => Object.assign({ id: d.id }, d.data()));
    const per = {}, wb = { a: [], b: [] };
    const rebuild = c => { E.D[c] = Object.keys(per).reduce((acc, id) => acc.concat(per[id].b[c] || []), []); E.changed(c); };
    const attach = ids => {
      Object.keys(per).forEach(id => { if (!ids.includes(id)) { per[id].u.forEach(u => { try { u(); } catch (e) { } }); delete per[id]; PERSONAL.forEach(rebuild); } });
      ids.forEach(id => { if (per[id]) return; const p = per[id] = { u: [], b: {} };
        PERSONAL.forEach(c => p.u.push(fs.collection(c).where('workerId', '==', id).onSnapshot({ includeMetadataChanges: true }, s => { track(c, s); p.b[c] = docs(s); rebuild(c); }, err => { p.b[c] = []; bad(c, err); }))); });
      first('personal');
    };
    unsubs.push(() => Object.keys(per).forEach(id => per[id].u.forEach(u => { try { u(); } catch (e) { } })));
    const setWorkers = () => { const m = new Map(); wb.a.concat(wb.b).forEach(w => m.set(w.id, w)); E.D.workers = [...m.values()]; if (!staff) attach(E.D.workers.map(w => w.id)); first('workers'); E.changed('workers'); };
    E.cfg.cols.forEach(c => {
      E.D[c] = [];
      if (!staff && PERSONAL.includes(c)) return;
      if (!staff && c === 'workers') {
        /* own profile: exact lower-case e-mail; if nothing matches, try the usual upper-case spellings of older records */
        let fell = false;
        unsubs.push(fs.collection(c).where('email', '==', mailL).onSnapshot({ includeMetadataChanges: true }, s => {
          track(c, s); wb.a = docs(s);
          if (!wb.a.length && !fell && !s.metadata.fromCache) { fell = true; const v = [...new Set([mailL.toUpperCase(), mailL.charAt(0).toUpperCase() + mailL.slice(1)])].filter(x => x !== mailL); unsubs.push(fs.collection(c).where('email', 'in', v).onSnapshot(s2 => { wb.b = docs(s2); setWorkers(); }, () => { })); }
          setWorkers();
        }, err => { E.D[c] = []; bad(c, err); }));
        return;
      }
      unsubs.push(fs.collection(c).onSnapshot({ includeMetadataChanges: true }, s => {
        track(c, s); E.D[c] = docs(s); first(c); E.changed(c);
      }, err => { E.D[c] = []; bad(c, err); }));
    });
    cfgDocs.forEach(c => {
      E.D[c] = {};
      unsubs.push(fs.collection(c).doc('config').onSnapshot({ includeMetadataChanges: true }, s => {
        track(c, s); E.D[c] = s.exists ? s.data() : {}; first(c); E.changed(c);
      }, err => { E.D[c] = {}; bad(c, err); }));
    });
    if (!staff) E.D.emailSettings = {};
    /* activity log: admins only (also keeps non-admin phones light) */
    E.D.timeline = [];
    if (E.can('admin')) unsubs.push(fs.collection('timeline').orderBy('dateStr', 'desc').limit(500).onSnapshot(s => { E.D.timeline = s.docs.map(d => Object.assign({ id: d.id }, d.data())); E.changed('timeline'); }, () => { }));
    /* directory of people who can sign in (used by Users screen and Chat) */
    E.D.users = [];
    unsubs.push(fs.collection(E.cfg.usersCol).onSnapshot(s => { E.D.users = s.docs.map(d => Object.assign({ id: d.id }, d.data())); first('users'); E.changed('users'); }, err => { first('users'); }));
  });
  E.stopData = () => { while (unsubs.length) { try { unsubs.pop()(); } catch (e) { } } };

  /* ---------- writes ---------- */
  E.ref = (col, id) => fs.collection(col).doc(id);
  E.newId = col => fs.collection(col).doc().id;
  E.stamp = (o, isNew) => {
    o.modifiedAt = E.today(); o.modifiedBy = E.who(); o.modifiedByEmail = E.me.email;
    if (isNew) { o.createdAt = E.today(); o.createdBy = E.who(); o.createdByEmail = E.me.email; }
    return o;
  };
  /* create (no id) or merge-update (id). Returns the id. */
  E.save = async (col, o, role) => {
    E.need(role || 'editor');
    const d = clean(Object.assign({}, o)), id = d.id; delete d.id;
    if (id) { E.stamp(d, false); await fs.collection(col).doc(id).set(d, { merge: true }); return id; }
    E.stamp(d, true); const r = await fs.collection(col).add(d); return r.id;
  };
  E.setCfg = async (name, o) => { E.need('admin'); const d = clean(Object.assign({}, o)); E.stamp(d, false); await fs.collection(name).doc('config').set(d, { merge: true }); };
  E.remove = async (col, id, role) => { E.need(role || 'admin'); await fs.collection(col).doc(id).delete(); };
  E.tx = fn => fs.runTransaction(fn);
  E.batch = () => fs.batch();
  E.log = (action, type, details, workerId, extra) => {
    try {
      return fs.collection('timeline').add(clean(Object.assign({
        action, type, details, workerId: workerId || null, userId: E.me.uid || null, userEmail: E.me.email, userName: E.who(), userRole: E.role,
        timestamp: firebase.firestore.FieldValue.serverTimestamp(), dateStr: new Date().toISOString()
      }, extra || {}))).catch(() => { });
    } catch (e) { /* the log must never break a save */ }
  };

  /* ---------- lookups ---------- */
  E.worker = id => (E.D.workers || []).find(w => w.id === id);
  E.wname = id => (E.worker(id) || {}).name || 'Unknown';
  E.depts = () => (E.D.departments || []).map(d => d.name).filter(Boolean).sort();
  /* a viewer only ever sees the worker record(s) that carry their own login email */
  E.myWorkers = () => (E.D.workers || []).filter(w => (w.email || '').toLowerCase() === (E.me.email || '').toLowerCase());
  E.visibleWorkers = () => E.can('editor') ? (E.D.workers || []) : E.myWorkers();
  E.visibleIds = () => new Set(E.visibleWorkers().map(w => w.id));
  E.activeWorkers = () => (E.D.workers || []).filter(w => (w.status || 'Active') === 'Active');

  /* human friendly Firebase errors */
  E.explain = e => {
    const c = (e && e.code) || '';
    if (c === 'permission-denied') return 'Permission denied by the database rules. Check your role, or ask the admin.';
    if (c === 'unavailable' || c === 'auth/network-request-failed') return 'No connection. Your change is kept on this device and will upload when you are online.';
    if (c === 'failed-precondition' && /index/i.test(e.message)) return 'The database needs an index (see firebase/firestore.indexes.json).';
    return (e && e.message) || String(e);
  };
})(window.ERP);
