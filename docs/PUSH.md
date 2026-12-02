# Phone notifications (works when the app is closed)

The app side is already built. Notifications also need a small **server part** (Firebase Cloud Functions) because a website on GitHub Pages cannot send pushes by itself. One-time setup, about 15 minutes.

## What people receive
| Who | Notification |
|---|---|
| Worker | 💵 "Your Nov 2026 payslip is ready" (when you finalise a slip) |
| Worker | 🏦 New loan / advance recorded · ✏️ amount changed · 🎉 fully repaid |
| Everyone | 💬 Chat messages |
| Admins / editors | ⏰ Daily 9:00 reminder from the 20th: "N workers still need a slip" |
| Anyone you choose | 📣 Announcement (My Profile → Send a notification) |

Every person can switch each type off in **My Profile → Phone notifications**.

## One-time setup
1. **Blaze plan.** Firebase console → project *lk-salary* → bottom-left "Upgrade" → Blaze (pay as you go). Cloud Functions need it. Normal use of this app costs nothing (it stays inside the free allowance). You can set a budget alert of e.g. $1.
2. **Web Push key.** Firebase console → ⚙ Project settings → **Cloud Messaging** → *Web configuration* → **Generate key pair**. Copy the long key and paste it into `js/core/config.js`:
   `vapidKey: 'PASTE_HERE',`  then upload the file to GitHub.
3. **Region.** Firebase console → Firestore Database → *Settings* shows the database location. Open `firebase/functions/index.js` and set `REGION` to match (examples are in the file). If you get it wrong, the deploy tells you; change it and deploy again.
4. **Deploy the server** (on a computer, once):
   ```
   npm install -g firebase-tools
   firebase login
   cd firebase/functions && npm install && cd ..
   firebase deploy --only functions,firestore:rules
   ```
   (run the last command inside the `firebase` folder). It also publishes the new rules for `pushTokens` and `pushOutbox`.
5. **Turn it on, on each phone.** Open the app → **My Profile → Phone notifications → Turn on** → Allow. Then press **Send me a test**.

## Phones
* **Android (Chrome / Edge / Samsung Internet):** works straight away, installed or not.
* **iPhone / iPad:** Apple only allows it for an installed app and iOS 16.4 or newer. In Safari tap Share → **Add to Home Screen**, open the app from the home screen, then turn notifications on.
* **Computer (Chrome / Edge / Firefox):** works.

## If a test does not arrive
* My Profile must say **ON**. If it says BLOCKED, allow notifications for the site in browser / phone settings.
* Firebase console → Functions → Logs shows errors (wrong region and missing Blaze plan are the usual ones).
* Phone in battery-saver may delay pushes; open the app once and try again.
* Notifications are sent to the e-mail the person signs in with. A worker only gets payslip / loan notices if their **worker profile has the same e-mail** they sign in with.

## Privacy
A notification contains only a short title and message (for example the take-home amount). Phones may show it on the lock screen; people can switch the payslip type off in My Profile.
