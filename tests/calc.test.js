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

console.log(pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
