#!/bin/bash
# Double-click this file on a Mac (or run it in Terminal) to publish the notification server and the security rules.
# If macOS says it cannot be opened: right-click it > Open > Open.  Or in Terminal:  chmod +x deploy-notifications.command
cd "$(dirname "$0")" || exit 1
echo "=== Lanka Shoe Salary: publishing notifications to Firebase project lk-salary ==="
if ! command -v node >/dev/null 2>&1; then echo; echo "Node.js is not installed. Install the LTS version from https://nodejs.org , then double-click this file again."; read -r -p "Press Enter to close"; exit 1; fi
if ! command -v firebase >/dev/null 2>&1; then echo "Installing Firebase tools (one time)..."; npm install -g firebase-tools || sudo npm install -g firebase-tools; fi
firebase login
( cd functions && npm install )
firebase deploy --only functions,firestore:rules --project lk-salary
echo; echo "Finished. If you saw errors, copy them and send them to me."
read -r -p "Press Enter to close"
