/* Payroll calculation engine. PURE functions only (no DOM, no Firestore) so it can be unit-tested in Node:  node tests/calc.test.js
   Loans and advances are kept on exactly the same data shape as the old salary app:
     { amount, installment, paid, remaining, paidMonths[], status, startMonth, history[{amountAdded, installmentAdded, startMonth,...}] }
   New optional field: manualPayments[{id,date,amount,mode:'cash'|'writeoff',note}] for repayments / write-offs made outside a pay slip.
   TRUTH RULE: paid / remaining / paidMonths / status can always be recomputed from the Paid pay slips + manualPayments (settle()).
   A history entry's installmentAdded is the CHANGE it made to the monthly installment, so  entity.installment = sum(installmentAdded). */
(function (root) {
  'use strict';
  const r2 = v => Math.round((Number(v) || 0) * 100) / 100;
  const KIND = {
    loan: { arr: 'loansDeducted', id: 'loanId', prefix: 'loan_', label: 'Loan' },
    advance: { arr: 'advancesDeducted', id: 'advanceId', prefix: 'advance_', label: 'Advance' }
  };

  /* the installment that applies in a given slip month: only portions whose first-deduction month has arrived */
  function portions(e) {
    const h = e.history || [];
    if (!h.length) return [{ inst: e.installment || 0, start: e.startMonth || '' }];
    return h.map(x => ({ inst: x.installmentAdded || 0, start: x.startMonth || e.startMonth || '' }));
  }
  function dueInstallment(e, month) {
    let t = 0;
    portions(e).forEach(p => { if (!p.start || p.start <= month) t += p.inst; });
    return Math.max(0, r2(t));
  }
  /* sum of actual deductions made through Paid slips + manual repayments, rebuilt from scratch */
  function settle(e, slips, kind) {
    const K = KIND[kind];
    let paid = 0; const months = [];
    (slips || []).forEach(s => {
      if (s.status !== 'Paid') return;
      (s[K.arr] || []).forEach(x => { if (x[K.id] === e.id) { paid += Number(x.amount) || 0; if (!months.includes(s.month)) months.push(s.month); } });
    });
    let cash = 0, wo = 0;
    (e.manualPayments || []).forEach(p => { if (p.mode === 'writeoff') wo += Number(p.amount) || 0; else cash += Number(p.amount) || 0; });
    const total = r2(e.amount || 0);
    const remaining = Math.max(0, r2(total - paid - cash - wo));
    return { paid: r2(paid + cash), writtenOff: r2(wo), remaining: remaining <= 0.01 ? 0 : remaining, paidMonths: months.sort(), status: remaining <= 0.01 ? 'Completed' : 'Active' };
  }
  /* what to deduct by default this month (never more than what is still owed) */
  function planDeduction(e, month) {
    if (e.status !== 'Active') return 0;
    if ((e.remaining || 0) <= 0.01) return 0;
    return Math.min(dueInstallment(e, month), r2(e.remaining || 0));
  }
  /* change in monthly installment produced by merging a new portion into an existing loan / advance */
  function installmentDelta(base, newInst, mode, custom) {
    if (mode === 'add') return r2(newInst);
    if (mode === 'keep') return 0;
    if (mode === 'replace') return r2(newInst - base);
    if (mode === 'custom') return r2(custom - base);
    throw new Error('Unknown merge mode');
  }
  function monthsLeft(e) {
    const inst = e.installment || 0;
    return inst > 0 ? Math.ceil((e.remaining || 0) / inst) : 0;
  }
  function sumAmt(a) { return r2((a || []).reduce((s, x) => s + (Number(x.amount) || 0), 0)); }
  function slipTotals(earnings, deductions) {
    const gross = sumAmt(earnings), ded = sumAmt(deductions);
    const basic = r2(((earnings || []).find(e => e.id === 'basic') || {}).amount || 0);
    return { basic, gross, totalAdditions: r2(gross - basic), totalDeductions: ded, net: r2(gross - ded) };
  }
  function componentDefault(c, basic) {
    if (c.calcType === 'fixed') return r2(c.value);
    if (c.calcType === 'percentage') return r2((basic || 0) * (c.value || 0) / 100);
    return 0; /* perHour / manual start at 0 and are typed in */
  }
  /* rows -> the fields stored on a salarySlips document */
  function slipFromRows(rows) {
    const on = rows.filter(r => r.on && r2(r.amount) > 0);
    const earnings = on.filter(r => r.kind === 'earning').map(r => ({ name: r.name, amount: r2(r.amount), id: r.id }));
    const deductions = on.filter(r => r.kind === 'deduction' || r.kind === 'loan' || r.kind === 'advance')
      .map(r => ({ name: r.name, amount: r2(r.amount), id: r.id, kind: r.kind === 'deduction' ? '' : r.kind }));
    const loansDeducted = on.filter(r => r.kind === 'loan').map(r => ({ loanId: r.ref, amount: r2(r.amount) }));
    const advancesDeducted = on.filter(r => r.kind === 'advance').map(r => ({ advanceId: r.ref, amount: r2(r.amount) }));
    const employer = on.filter(r => r.kind === 'employer').map(r => ({ name: r.name, amount: r2(r.amount), id: r.id }));
    const appliedAdditions = on.filter(r => r.oneoff === 'add').map(r => r.ref);
    const appliedDeductions = on.filter(r => r.oneoff === 'ded').map(r => r.ref);
    return Object.assign({ earnings, deductions, loansDeducted, advancesDeducted, employer, appliedAdditions, appliedDeductions }, slipTotals(earnings, deductions));
  }
  /* Sri Lanka EPF / ETF. isEpfable(earningRow) decides which earnings count (default: basic + fixed allowances). */
  function epfEtf(earnings, st, isEpfable) {
    const f = isEpfable || (e => e.id === 'basic' || e.id === 'allowances');
    const base = r2((earnings || []).filter(f).reduce((s, e) => s + (Number(e.amount) || 0), 0));
    st = st || {};
    return { base, emp: r2(base * (st.epfEmp ?? 8) / 100), co: r2(base * (st.epfCo ?? 12) / 100), etf: r2(base * (st.etf ?? 3) / 100) };
  }
  /* proportional no-pay amount for absent days */
  function noPay(basic, workDays, absent, half) {
    if (!workDays) return 0;
    return r2((basic / workDays) * ((absent || 0) + 0.5 * (half || 0)));
  }

  /* ================= editing a loan / advance =================
     Everything stored on an entry except the repayments is DERIVED from its portions (history):
       amount = sum(amountAdded)   installment = sum(installmentAdded)   type = the distinct portion types   startMonth = earliest portion
     and paid / remaining / paidMonths / status always come from settle().  rebuild() produces all of them in one go and
     validate() refuses any change that would make the books wrong (total below what is already recovered, zero installment ...). */
  const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;
  const money = n => r2(n).toFixed(2);

  /* the portions of an entry; an older record that has none gets one built from its own numbers (id 'm0'); portions without an id get 'i<index>' */
  function ensureHistory(e) {
    const h = e.history || [];
    if (h.length) return h.map((x, i) => Object.assign({}, x, { id: x.id || 'i' + i, startMonth: MONTH.test(x.startMonth || '') ? x.startMonth : (MONTH.test(e.startMonth || '') ? e.startMonth : (x.startMonth || '')) }));
    return [{ id: 'm0', date: e.issueDate || e.createdAt || '', type: e.type || '', amountAdded: r2(e.amount), installmentAdded: r2(e.installment), startMonth: e.startMonth || '', reason: e.reason || 'Initial (before history tracking)', addedBy: e.createdByEmail || 'system', addedByName: e.createdBy || 'System', migrated: true }];
  }
  function typeOf(hist, fallback) {
    const t = []; hist.forEach(h => String(h.type || '').split(' + ').map(x => x.trim()).filter(Boolean).forEach(x => { if (!t.includes(x)) t.push(x); }));
    return t.length ? t.join(' + ') : (fallback || '');
  }
  function sumHist(hist) {
    return { amount: r2(hist.reduce((s, h) => s + (Number(h.amountAdded) || 0), 0)), installment: r2(hist.reduce((s, h) => s + (Number(h.installmentAdded) || 0), 0)) };
  }
  /* stored total / installment that no longer equal the sum of the portions (damage from the old app); null when they agree */
  function drift(e) {
    const h = e.history || []; if (!h.length) return null;
    const s = sumHist(h), inst = Math.max(0, s.installment);
    if (Math.abs(s.amount - r2(e.amount)) <= 0.01 && Math.abs(inst - r2(e.installment)) <= 0.01) return null;
    return { storedAmount: r2(e.amount), histAmount: s.amount, storedInstallment: r2(e.installment), histInstallment: inst };
  }
  /* every derived field of an entry, from its portions + repayments + the Paid slips */
  function rebuild(e, hist, manual, slips, kind) {
    const s = sumHist(hist), amount = s.amount, installment = Math.max(0, s.installment);
    const st = settle(Object.assign({}, e, { amount, manualPayments: manual }), slips, kind);
    const starts = hist.map(h => h.startMonth).filter(Boolean).sort();
    return { history: hist, manualPayments: manual, amount, installment, type: typeOf(hist, e.type), startMonth: starts[0] || e.startMonth || '', paid: st.paid, remaining: st.remaining, paidMonths: st.paidMonths, status: st.status };
  }
  /* { errors[], warnings[], next } for a proposed set of portions + repayments. Nothing is written here. */
  function validate(e, hist, manual, slips, kind, fmt) {
    fmt = fmt || money; const errors = [], warnings = [], K = KIND[kind];
    if (!hist.length) errors.push('An entry needs at least one portion.');
    const orig = ensureHistory(e);
    hist.forEach((h, i) => {
      /* only portions that are being changed are checked field by field: an old untouched portion never blocks editing another one */
      const o = orig.find(x => x.id === h.id); if (o && JSON.stringify(o) === JSON.stringify(h)) return;
      const n = hist.length > 1 ? 'Portion ' + (i + 1) + ': ' : '';
      if (!(r2(h.amountAdded) > 0)) errors.push(n + 'the amount must be above 0.');
      if (!MONTH.test(h.startMonth || '')) errors.push(n + 'choose the first deduction month.');
      if (!isFinite(Number(h.installmentAdded))) errors.push(n + 'the installment is not a number.');
    });
    (manual || []).forEach(p => { if (!(r2(p.amount) > 0)) errors.push('A repayment amount must be above 0.'); });
    const next = rebuild(e, hist, manual || [], slips, kind);
    const st = settle(Object.assign({}, e, { amount: next.amount, manualPayments: manual || [] }), slips, kind);
    const recovered = r2(st.paid + st.writtenOff);
    if (recovered > next.amount + 0.005) errors.push(`${fmt(recovered)} is already recovered (pay slips and repayments), but the total would become ${fmt(next.amount)}. The total cannot be lower than what is already recovered.`);
    if (next.status === 'Active') {
      if (!(next.installment > 0)) errors.push('The monthly installment must be above 0 while a balance is still owed.');
      else if (next.installment > next.amount + 0.005) errors.push(`The monthly installment ${fmt(next.installment)} is larger than the total ${fmt(next.amount)}.`);
    }
    (slips || []).forEach(s => { if (s.status === 'Draft') (s[K.arr] || []).forEach(x => { if (x[K.id] === e.id && (Number(x.amount) || 0) > next.remaining + 0.005) warnings.push(`Draft slip #${s.slipNo} deducts ${fmt(x.amount)} but only ${fmt(next.remaining)} will remain: open that draft and correct it before finalising.`); }); });
    return { errors, warnings, next };
  }

  const api = { r2, KIND, portions, dueInstallment, settle, planDeduction, installmentDelta, monthsLeft, slipTotals, componentDefault, slipFromRows, epfEtf, noPay, ensureHistory, typeOf, sumHist, drift, rebuild, validate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root && root.ERP) root.ERP.calc = api;
})(typeof window !== 'undefined' ? window : null);
