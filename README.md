# Lanka Shoe Salary — modular edition

Same structure as the factory system (`window.ERP`, one script per screen, drawer + bottom-tab mobile layer, role-gated Firestore),
rebuilt from the single-file salary app. **It reads and writes the same Firestore collections, so your existing data works unchanged.**

## Deploy (GitHub Pages + Firebase)
1. Upload this whole folder to your GitHub repo (index.html at the root) and enable Pages.
2. Firebase console → project **lk-salary**:
   * Authentication → Settings → **Authorized domains**: add your `xxxx.github.io`.
   * Firestore → **Rules**: paste `firebase/firestore.rules` and publish.
   * Firestore → **Indexes**: create the two composite indexes in `firebase/firestore.indexes.json` (or `firebase deploy --only firestore` from the `firebase/` folder).
3. Open the site, sign in as `asifabooasif@gmail.com` (built-in admin). Create your security code when asked.
4. Settings → Departments; Salary Components → "Create the standard Sri Lanka set"; Users & Access → add editors / viewers.
5. Data Tools → Health check, then Download full backup.

## Tests (no browser needed)
    node tests/calc.test.js     # payroll maths
    node tests/smoke.js         # runs the real code against a fake Firestore: finalise, duplicate, over-deduction, edit, reverse, lock, health check, every screen renders

Read `docs/PLAN.md` first (what changed and why) and `docs/MIGRATION.md` before switching over.
