/* run:  node tests/calc.test.js */
const C = require('../js/core/calc.js');
let pass = 0, fail = 0;
const eq = (a, b, m) => { const ok = JSON.stringify(a) === JSON.stringify(b); ok ? pass++ : (fail++, console.log('FAIL', m, '\n  got', JSON.stringify(a), '\n  exp', JSON.stringify(b))); };

/* 1. installment honours each portion's first-deduction month */
const loan = { id: 'L1', amount: 30000, installment: 3000, remaining: 30000, status: 'Active', startMonth: '2026-01',
  history: [{ installmentAdded: 2000, startMonth: '2026-01', amountAdded: 20000 }, { installmentAdded: 1000, startMonth: '2026-03', amountAdded: 10000 }] };
eq(C.dueInstallment(loan, '2026-02'), 2000, 'Feb only first portion');
eq(C.dueInstallment(loan, '2026-03'), 3000, 'Mar both portions');
eq(C.dueInstallment(loan, '2025-12'), 0, 'before start');

/* 2. never deduct more than what is left */
eq(C.planDeduction(Object.assign({}, loan, { remaining: 1500 }), '2026-05'), 1500, 'cap at remaining');
eq(C.planDeduction(Object.assign({}, loan, { status: 'Completed' }), '2026-05'), 0, 'completed');

/* 3. legacy entity without history */
eq(C.dueInstallment({ installment: 500, startMonth: '2026-02' }, '2026-01'), 0, 'legacy before');
eq(C.dueInstallment({ installment: 500, startMonth: '2026-02' }, '2026-02'), 500, 'legacy on');

/* 4. settle rebuilds paid/remaining from Paid slips only */
const slips = [
  { status: 'Paid', month: '2026-01', loansDeducted: [{ loanId: 'L1', amount: 2000 }] },
  { status: 'Paid', month: '2026-02', loansDeducted: [{ loanId: 'L1', amount: 2000 }] },
  { status: 'Reversed', month: '2026-03', loansDeducted: [{ loanId: 'L1', amount: 3000 }] },
  { status: 'Draft', month: '2026-04', loansDeducted: [{ loanId: 'L1', amount: 3000 }] },
  { status: 'Paid', month: '2026-02', loansDeducted: [{ loanId: 'OTHER', amount: 999 }] }
];
eq(C.settle(loan, slips, 'loan'), { paid: 4000, writtenOff: 0, remaining: 26000, paidMonths: ['2026-01', '2026-02'], status: 'Active' }, 'settle');

/* 5. manual cash repayment + write-off finish the loan */
const l2 = Object.assign({}, loan, { manualPayments: [{ amount: 20000, mode: 'cash' }, { amount: 6000, mode: 'writeoff' }] });
eq(C.settle(l2, slips, 'loan'), { paid: 24000, writtenOff: 6000, remaining: 0, paidMonths: ['2026-01', '2026-02'], status: 'Completed' }, 'manual + writeoff');

/* 6. merge modes */
eq(C.installmentDelta(2000, 1000, 'add'), 1000, 'add');
eq(C.installmentDelta(2000, 1000, 'keep'), 0, 'keep');
eq(C.installmentDelta(2000, 1500, 'replace'), -500, 'replace');
eq(C.installmentDelta(2000, 0, 'custom', 2500), 500, 'custom');

/* 7. slip totals + rows -> doc */
const rows = [
  { id: 'basic', kind: 'earning', name: 'Basic Salary', amount: 50000, on: true },
  { id: 'c1', kind: 'earning', name: 'Transport', amount: 2000, on: true },
  { id: 'c9', kind: 'earning', name: 'Meal', amount: 3000, on: false },
  { id: 'c3', kind: 'deduction', name: 'EPF (Employee)', amount: 4000, on: true },
  { id: 'loan_L1', kind: 'loan', name: 'Loan - Personal', amount: 2000, on: true, ref: 'L1' },
  { id: 'add_x', kind: 'earning', name: 'Bonus', amount: 1000, on: true, oneoff: 'add', ref: 'x' },
  { id: 'e1', kind: 'employer', name: 'EPF (Employer)', amount: 6000, on: true }
];
const d = C.slipFromRows(rows);
eq([d.basic, d.gross, d.totalAdditions, d.totalDeductions, d.net], [50000, 53000, 3000, 6000, 47000], 'totals');
eq(d.loansDeducted, [{ loanId: 'L1', amount: 2000 }], 'loansDeducted');
eq(d.employer, [{ name: 'EPF (Employer)', amount: 6000, id: 'e1' }], 'employer part is outside net');
eq(d.appliedAdditions, ['x'], 'one-off addition tracked');
eq(d.earnings.some(e => e.id === 'c9'), false, 'excluded row is not on the slip');

/* 8. EPF / ETF: 8% employee, 12% employer, 3% ETF on basic + fixed allowances */
eq(C.epfEtf([{ id: 'basic', amount: 50000 }, { id: 'allowances', amount: 5000 }, { id: 'c1', amount: 2000 }], {}), { base: 55000, emp: 4400, co: 6600, etf: 1650 }, 'epf');

/* 9. component defaults and no-pay */
eq(C.componentDefault({ calcType: 'percentage', value: 8 }, 50000), 4000, 'pct');
eq(C.componentDefault({ calcType: 'fixed', value: 2500 }, 50000), 2500, 'fixed');
eq(C.componentDefault({ calcType: 'manual', value: 99 }, 50000), 0, 'manual');
eq(C.noPay(26000, 26, 2, 1), 2500, 'no-pay 2.5 days');

/* 10. rounding: no float drift */
eq(C.slipTotals([{ id: 'basic', amount: 0.1 }, { id: 'a', amount: 0.2 }], []).gross, 0.3, 'float');

/* 11. editing entries: everything derives from the portions, and bad edits are refused */
const adv = { id: 'A1', workerId: 'w', type: 'Salary advance', amount: 3000, installment: 1000, startMonth: '2026-01', status: 'Active', paid: 1000, remaining: 2000,
  history: [{ id: 'p1', type: 'Salary advance', amountAdded: 2000, installmentAdded: 1000, startMonth: '2026-01' }, { id: 'p2', type: 'Festival advance', amountAdded: 1000, installmentAdded: 0, startMonth: '2026-02' }] };
const aSlips = [{ status: 'Paid', month: '2026-01', slipNo: 'S1', advancesDeducted: [{ advanceId: 'A1', amount: 1000 }] }];
eq(C.drift(adv), null, 'consistent entry has no drift');
eq(C.drift(Object.assign({}, adv, { amount: 3500 })).histAmount, 3000, 'drift detected');
const rb = C.rebuild(adv, adv.history, [], aSlips, 'advance');
eq([rb.amount, rb.installment, rb.paid, rb.remaining, rb.status, rb.type, rb.startMonth], [3000, 1000, 1000, 2000, 'Active', 'Salary advance + Festival advance', '2026-01'], 'rebuild');
/* raise a portion */
const up = adv.history.map(h => h.id === 'p2' ? Object.assign({}, h, { amountAdded: 1500 }) : h);
let v = C.validate(adv, up, [], aSlips, 'advance'); eq([v.errors.length, v.next.amount, v.next.remaining], [0, 3500, 2500], 'edit amount up');
/* lower below what is already recovered */
v = C.validate(adv, adv.history.map(h => h.id === 'p1' ? Object.assign({}, h, { amountAdded: 500 }) : h).filter(h => h.id === 'p1'), [], aSlips, 'advance'); eq(v.errors.length > 0, true, 'total below recovered is refused');
v = C.validate(adv, adv.history.filter(h => h.id === 'p2'), [], aSlips, 'advance'); eq([v.errors.length, v.next.amount, v.next.remaining, v.next.status], [0, 1000, 0, 'Completed'], 'removing a portion so the total equals what is recovered completes the entry');
/* exactly recovered completes it */
v = C.validate(adv, [Object.assign({}, adv.history[0], { amountAdded: 1000 })], [], aSlips, 'advance'); eq([v.errors.length, v.next.remaining, v.next.status], [0, 0, 'Completed'], 'total == recovered completes the entry');
/* installment rules */
v = C.validate(adv, adv.history.map(h => Object.assign({}, h, { installmentAdded: 0 })), [], aSlips, 'advance'); eq(v.errors.length, 1, 'zero installment while owed is refused');
v = C.validate(adv, adv.history.map(h => h.id === 'p1' ? Object.assign({}, h, { installmentAdded: 5000 }) : h), [], aSlips, 'advance'); eq(v.errors.length, 1, 'installment larger than total is refused');
/* repayments */
v = C.validate(adv, adv.history, [{ id: 'm1', amount: 500, mode: 'cash' }], aSlips, 'advance'); eq([v.errors.length, v.next.paid, v.next.remaining], [0, 1500, 1500], 'cash repayment counted');
v = C.validate(adv, adv.history, [{ id: 'm1', amount: 2500, mode: 'cash' }], aSlips, 'advance'); eq(v.errors.length > 0, true, 'repayment beyond the total is refused');
/* a draft that would over-deduct only warns */
v = C.validate(adv, adv.history, [{ id: 'm1', amount: 1900, mode: 'cash' }], aSlips.concat([{ status: 'Draft', month: '2026-02', slipNo: 'S2', advancesDeducted: [{ advanceId: 'A1', amount: 1000 }] }]), 'advance'); eq([v.errors.length, v.warnings.length], [0, 1], 'draft warning');
/* legacy entry without history */
const old = { id: 'L9', type: 'Personal', amount: 900, installment: 300, startMonth: '2026-03', issueDate: '2026-03-02' };
const oh = C.ensureHistory(old); eq([oh.length, oh[0].id, oh[0].amountAdded, oh[0].installmentAdded], [1, 'm0', 900, 300], 'legacy entry gets one portion');
eq(C.rebuild(old, oh, [], [], 'loan').amount, 900, 'legacy rebuild keeps the total');
/* cents never drift */
eq(C.rebuild({ id: 'x' }, [{ amountAdded: 0.1, installmentAdded: 0.1 }, { amountAdded: 0.2, installmentAdded: 0.2 }], [], [], 'loan').amount, 0.3, 'float');

console.log(pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
