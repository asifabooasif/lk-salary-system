FIREBASE FOLDER (Lanka Shoe Salary)

firestore.rules             security rules (who can read / write what)
firebase.json               tells Firebase what to publish
functions/index.js          the notification server (push to phones)
functions/package.json      its settings
deploy-notifications.command  MAC: double-click to publish everything (no typing)

A file whose name starts with a dot, like .firebaserc, is HIDDEN on a Mac.
Show hidden files in Finder:  press  Command + Shift + .   (full stop).  Press again to hide.
You do NOT need .firebaserc: the deploy file above already names the project (lk-salary).

Manual way in Terminal, inside this folder:
  npm install -g firebase-tools
  firebase login
  (cd functions && npm install)
  firebase deploy --only functions,firestore:rules --project lk-salary
