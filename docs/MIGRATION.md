# Switching from the single-file app (safe order)
1. Open the OLD app → Settings → Export JSON (and/or Firestore console → Export). Keep it.
2. Deploy this version on a NEW address first (e.g. a `/salary-new/` folder). Both versions use the same data, so you can compare screens side by side.
3. Publish `firebase/firestore.rules` **after** checking that every real user has a `userRoles/<lowercase email>` document. (Old rules may have been open: tighten only when ready.)
4. Sign in as admin → Data Tools → **Health check**. Fix anything flagged ("Repair" recalculates loan / advance balances from the slips).
5. Salary Components → create the standard set; delete any component duplicated from the old in-memory defaults; decide how to treat ETF (see PLAN §3 #16).
6. For a few days, do real work in the new app for ONE month (Payroll Run), compare net pay with the old app.
7. Month Close the finished month. Retire the old file (keep it read-only).
Old slips keep their old numbers and layout; new ones are numbered `SL-YYMM-0001`.
