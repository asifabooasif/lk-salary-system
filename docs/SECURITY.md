# Security guide

## What changed
* **Workers only receive their own data.** A worker's phone now asks Firebase only for *their* worker profile and *their* loans, advances, slips, attendance and one-offs. Colleagues' pay is never downloaded to their phone.
* **That is also enforced on the server** by the optional STRICT rules (below). Until you publish them, a technically skilled worker could still ask Firebase for everything with browser tools. The app does not do it, but the old rules allowed it.
* **Auto sign-out** after inactivity (admin 20 min, editor 30, worker 60; change in *Security Center*). A 60-second warning appears first. A phone that slept longer than the limit asks for sign-in again.
* **Privacy blur** when the app goes to the background (app switcher). Can be switched off in *My Profile*.
* **Wrong-password lock:** 5 wrong tries lock the form for 30 s, then 1, 2 and 5 minutes.
* **Security Center** (admin menu, *System*): admins count, stale accounts, workers without e-mail, duplicate e-mails, and a one-tap fix for non-lower-case worker e-mails.
* **Sign-in log:** every sign-in and sign-out is recorded in *Activity Log → Sign-ins*.

## Turn on STRICT privacy (recommended, 5 minutes)
1. Open the app as admin → **Security Center**. If it shows red "worker e-mails are not lower-case", press **Fix now** first.
2. Mac: double-click `firebase/deploy-strict-rules.command` (right-click → Open the first time). Or in Terminal inside the `firebase` folder:
   `firebase deploy --only firestore:rules --config firebase.strict.json --project lk-salary`
3. **Test (1 minute).** Sign in as a worker on a computer, open the browser console (F12) and run:
   ```
   ERP.fs.collection('loans').get().then(s => console.log('rows', s.size)).catch(e => console.log('blocked:', e.code))
   ```
   Strict rules active → `blocked: permission-denied`. Old rules → it prints a number (everyone's loans).
   Then check the worker still sees their own payslips, loans and chat normally.
4. **Go back any time:** double-click `firebase/deploy-notifications.command`, which publishes the normal rules again.

### Things strict rules need
* Each worker's profile must have the **e-mail they sign in with, in lower-case** (the app saves lower-case; Security Center fixes old ones).
* Every worker-owned record has a `workerId` (all of them already do).
* The list of people who can sign in (names, e-mails, roles) stays readable to signed-in users, because chat needs it.

## Good habits
* Keep 1–3 admins. Give everyone else *editor* or *worker*.
* Suspend people who leave (Users). They are signed out immediately.
* Ask staff to use Google sign-in with 2-step verification turned on in their Google account.
