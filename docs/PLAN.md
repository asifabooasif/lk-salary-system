# Plan: what was built, what changed, and why

## 1. Same structure as the factory system
| Factory system | Salary system |
|---|---|
| `window.ERP` / `E`, one JS file per screen, `E.route` + `E.nav` | identical |
| drawer menu in collapsible groups, bottom tabs on phones | identical (`js/core/router.js`, `js/mobile.js`, `css/mobile.css`) |
| roles + Users & Access, role-gated Firestore rules | admin / editor / viewer in `userRoles` (same collection as before) |
| audit log, month close, backup / restore / erase, health check | Activity Log, Month Close, Data Tools |
| PWA (manifest + service worker) | same |
Difference: the factory keeps a local IndexedDB copy and syncs it. Payroll must have **one truth** shared by every phone, so the salary system reads Firestore live (real-time listeners) with Firestore's own offline cache.

## 2. Your data stays where it is
Collections are unchanged: `workers, additions, deductions, loans, advances, salarySlips, salaryComponents, departments, timeline, userRoles` and the single `config` documents in `company, salarySettings, payslipDesign, emailSettings, whatsappSettings`.
New (additive only): `attendance`, `counters/slips`, `adminPrivate/security`. Old data needs no conversion.

## 3. Problems found in the old single-file app, and the fix
| # | Old behaviour | Now |
|---|---|---|
| 1 | Security code `7860` typed inside the page; "console blocker" and DevTools wipe (does not protect anything, annoys you) | Code stored as a hash in an admin-only document; real protection = Firestore rules + roles. Blocker removed. |
| 2 | Roles were checked only in the browser; `userRoles` had to be readable *before* sign-in | `firestore.rules` enforce roles on the server; roles are read after sign-in. |
| 3 | Finalising a slip updated slip, loans, advances in separate writes; a failure half-way left wrong balances; two people could double-deduct | One Firestore **transaction** (`E.slipApply`) reading balances fresh; over-deduction and same-month double deduction are refused. |
| 4 | Loan "paid / remaining" were counters changed by slips, editing and deleting | Always recomputable from Paid slips + repayments (`calc.settle`); Health check proves it; one click repairs drift. |
| 5 | "Keep / replace / custom installment" on merge was ignored by the per-month rule (history sum was used) | History stores the installment *change* of each portion, so the chosen option really applies, and each portion keeps its own first-deduction month. |
| 6 | One-off bonuses / deductions added on a worker never reached a pay slip | Pulled into that month's slip (toggle-able), marked "on slip #…", released if the slip is reversed. |
| 7 | Deducting more than the balance was possible; last installment not capped | Capped at the remaining balance. |
| 8 | Editing a loan history entry rewrote already-paid slips silently | Paid slips are never rewritten; balance recalculated from real slips. |
| 9 | Deleting a Paid slip or a used loan was allowed | Paid slips must be reversed first (admin + code); used loans cannot be deleted — use Repay / write-off. |
| 10 | No month lock | Month Close locks slips, one-offs, attendance. |
| 11 | Slip numbers `SL-` + clock digits (could repeat) | `SL-YYMM-0001` from a counter inside the transaction (old numbers untouched). |
| 12 | Chat used worker IDs as participants, so workers could never really chat | Chat between sign-in users by e-mail. Old chat messages are not shown. |
| 13 | Names inserted into pages without escaping | Everything escaped. |
| 14 | Auto-opening WhatsApp windows after finalising (browsers block them) | "Slip ready" panel with one-tap WhatsApp / Print / e-mail. |
| 15 | PDF (jsPDF) cannot draw Sinhala / Tamil | New **Print / Save PDF** uses the browser's fonts; jsPDF file kept for English names. |
| 16 | ETF 3% was a *deduction from the worker* | ⚠ In Sri Lanka ETF (3%) and EPF 12% are paid by the **employer**. New component type "Employer contribution" (not deducted, shown in EPF/ETF report and Month Close). **Check with your accountant** and fix existing slips if needed. |
| 17 | Default components lived only in memory (never saved) | Explicit "Create standard set" button. |

## 4. New features (to match the factory system)
Payroll Run (whole month in one screen, bulk finalise, bank-transfer CSV) · Month Close · Attendance + overtime / no-pay suggestions · Loans & Advances Ledger with projections · cash repayment & write-off · EPF/ETF statement, outstanding balances, slip status · Health check · full backup / restore / selective erase · worker sign-in invitation (viewer sees only own slips) · account menu (name, theme, notifications) · email verification gate · dark mode.

## 5. Not verified — please test on your project
I ran the payroll logic against a **fake in-memory Firestore** (72 checks pass), but I could not reach your real Firebase. Verify:
1. **Rules**: publish `firestore.rules`, then sign in as admin, editor, viewer and try each screen. Check the Rules Playground for the chat queries (the `array-contains` + `'*'` pattern is the least certain part).
2. **Indexes** for chat (two composite indexes) — Firestore shows a link in the console if one is missing.
3. **Viewer privacy**: viewers are filtered in the app, but the rules let any signed-in user *read* payroll collections. To hard-enforce, add a `workerEmail` field to slips / loans / advances and require it in the rules. Say the word and I will add it (plus a one-click fill for old records).
4. **Email/password sign-up**: in Firebase Authentication consider disabling "Allow users to sign up" (Identity Platform) — rules already require a verified e-mail and a `userRoles` entry.
5. PDF/QR/EmailJS libraries load from CDNs; they are optional and the app degrades gracefully.
6. Old `userRoles` documents typed with capital letters: run Data Tools → "Convert user-role IDs to lowercase".

## 6. File map
`index.html` · `css/theme.css, mobile.css` · `js/core/` config, utils, **calc (pure payroll maths, unit-tested)**, store (Firestore), security, auth, router · `js/modules/` one file per screen · `firebase/` rules + indexes · `tests/` · `sw.js`, `manifest.json`.
