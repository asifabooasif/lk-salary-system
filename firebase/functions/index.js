/* Push notifications for Lanka Shoe Salary.  Deploy:  cd firebase && firebase deploy --only functions,firestore:rules
   Needs the Firebase Blaze (pay-as-you-go) plan. Usage of this app stays inside the free allowance. See ../../docs/PUSH.md.

   REGION must be near your Firestore database (Firebase console > Firestore > Settings shows its location):
     Firestore in Mumbai / asia-south1        -> 'asia-south1'
     Firestore in us-central / nam5           -> 'us-central1'
     Firestore in eur3 (Europe multi-region)  -> 'europe-west1'
   A wrong region makes the deploy fail with a clear message; just change it and deploy again. */
const REGION = 'us-central1';

const { onDocumentWritten, onDocumentCreated } = require('firebase-functions/v2/firestore');
const { onSchedule } = require('firebase-functions/v2/scheduler');
const { setGlobalOptions } = require('firebase-functions/v2');
const admin = require('firebase-admin');
admin.initializeApp();
const db = admin.firestore();
setGlobalOptions({ region: REGION, maxInstances: 5 });

const money = n => 'Rs ' + Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const monthLabel = ym => { const [y, m] = String(ym || '').split('-'); return MONTHS[(+m || 1) - 1] + ' ' + y; };
const lc = s => String(s || '').trim().toLowerCase();

/* ---- find the devices to notify. who = { emails:[...] } | { roles:[...] } | { all:true }; type = payslip | loans | chat | alerts (people can switch types off) ---- */
async function devices(who, type) {
  const col = db.collection('pushTokens'), docs = [];
  if (who.all) (await col.get()).forEach(d => docs.push(d));
  else if (who.roles) for (let i = 0; i < who.roles.length; i += 10) (await col.where('role', 'in', who.roles.slice(i, i + 10)).get()).forEach(d => docs.push(d));
  else { const em = [...new Set((who.emails || []).map(lc).filter(Boolean))]; for (let i = 0; i < em.length; i += 30) (await col.where('email', 'in', em.slice(i, i + 30)).get()).forEach(d => docs.push(d)); }
  return docs.filter(d => { const o = d.data().off || {}; return !o[type]; });
}
/* ---- send one notification to many devices; remove tokens that no longer exist ---- */
async function send(docs, n) {
  if (!docs.length) return { sent: 0, failed: 0 };
  const data = { title: String(n.title || ''), body: String(n.body || ''), route: String(n.route || ''), type: String(n.type || ''), tag: String(n.tag || n.type || 'lk') };
  let sent = 0, failed = 0;
  for (let i = 0; i < docs.length; i += 500) {
    const batch = docs.slice(i, i + 500), res = await admin.messaging().sendEach(batch.map(d => ({ token: d.data().token, data, webpush: { headers: { Urgency: 'high', TTL: '86400' } }, android: { priority: 'high' } })));
    const dead = []; res.responses.forEach((r, k) => { if (r.success) sent++; else { failed++; const c = r.error && r.error.code; if (c === 'messaging/registration-token-not-registered' || c === 'messaging/invalid-registration-token') dead.push(batch[k].ref.delete()); } });
    await Promise.all(dead);
  }
  return { sent, failed };
}
const notifyEmails = async (emails, n) => send(await devices({ emails }, n.type), n);
const workerEmail = async id => { if (!id) return ''; const s = await db.collection('workers').doc(id).get(); return s.exists ? lc(s.data().email) : ''; };

/* 1) payslip finalised -> tell the worker */
exports.onSlipPaid = onDocumentWritten('salarySlips/{id}', async e => {
  const b = e.data.before.exists ? e.data.before.data() : null, a = e.data.after.exists ? e.data.after.data() : null;
  if (!a || a.status !== 'Paid' || (b && b.status === 'Paid')) return;
  const em = await workerEmail(a.workerId); if (!em) return;
  await notifyEmails([em], { type: 'payslip', title: '💵 Your ' + monthLabel(a.month) + ' payslip is ready', body: 'Take-home pay ' + money(a.net) + '. Tap to open.', route: 'slips', tag: 'slip-' + a.month });
});

/* 2) loans & advances: new, changed amount, fully repaid -> tell the worker */
const entry = (col, what) => onDocumentWritten(col + '/{id}', async e => {
  const b = e.data.before.exists ? e.data.before.data() : null, a = e.data.after.exists ? e.data.after.data() : null; if (!a) return;
  let title, body;
  if (!b) { title = '🏦 New ' + what + ' recorded'; body = money(a.amount) + (a.installment ? ', ' + money(a.installment) + ' a month' : '') + (a.startMonth ? ' from ' + monthLabel(a.startMonth) : '') + '.'; }
  else if (b.status !== 'Completed' && a.status === 'Completed') { title = '🎉 Your ' + what + ' is fully repaid'; body = 'Nothing more to pay on this ' + what + '.'; }
  else if (Number(b.amount) !== Number(a.amount)) { title = '✏️ Your ' + what + ' was updated'; body = 'Total is now ' + money(a.amount) + ', balance ' + money(a.remaining) + '.'; }
  else return;
  const em = await workerEmail(a.workerId); if (!em) return;
  await notifyEmails([em], { type: 'loans', title, body, route: 'ledger', tag: col + '-' + e.params.id });
});
exports.onLoan = entry('loans', 'loan');
exports.onAdvance = entry('advances', 'advance');

/* 3) chat message -> everyone in the room except the sender */
exports.onChat = onDocumentCreated('chatMessages/{id}', async e => {
  const m = e.data.data(), parts = m.participants || [], sender = lc(m.senderEmail);
  const docs = (parts.includes('*') ? await devices({ all: true }, 'chat') : await devices({ emails: parts.filter(p => lc(p) !== sender) }, 'chat')).filter(d => lc(d.data().email) !== sender);
  await send(docs, { type: 'chat', title: '💬 ' + (m.senderName || 'New message'), body: String(m.text || '').slice(0, 120), route: 'chat', tag: 'chat-' + (m.roomId || '') });
});

/* 4) test / announcement requested from the app (pushOutbox) */
exports.onOutbox = onDocumentCreated('pushOutbox/{id}', async e => {
  const r = e.data.data(); let who;
  if (r.type === 'test') who = { emails: [r.toEmail] };
  else if (r.type === 'announce') who = r.audience === 'workers' ? { roles: ['viewer'] } : r.audience === 'staff' ? { roles: ['admin', 'editor'] } : { all: true };
  else return;
  const res = await send(await devices(who, 'alerts'), { type: 'alerts', title: r.title, body: r.body, route: r.route || 'dashboard', tag: 'msg-' + e.params.id });
  await e.data.ref.set(Object.assign({ status: 'done', doneAt: Date.now() }, res), { merge: true });
});

/* 5) 9:00 every day from the 20th: remind admins / editors about workers still without a paid slip this month */
exports.dailyReminder = onSchedule({ schedule: '0 9 20-31 * *', timeZone: 'Asia/Colombo' }, async () => {
  const ym = new Date(Date.now() + 5.5 * 36e5).toISOString().slice(0, 7);
  const [ws, sl] = await Promise.all([db.collection('workers').get(), db.collection('salarySlips').where('month', '==', ym).get()]);
  const paid = new Set(); sl.forEach(d => { if (d.data().status === 'Paid') paid.add(d.data().workerId); });
  const missing = ws.docs.filter(d => (d.data().status || 'Active') === 'Active' && !paid.has(d.id)).length; if (!missing) return;
  await send(await devices({ roles: ['admin', 'editor'] }, 'alerts'), { type: 'alerts', title: '⏰ ' + missing + ' worker' + (missing > 1 ? 's' : '') + ' still need a ' + monthLabel(ym) + ' slip', body: 'Open Payroll Run to finish this month.', route: 'payrun', tag: 'reminder-' + ym });
});
