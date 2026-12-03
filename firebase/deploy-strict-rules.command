#!/bin/bash
# STRICT PRIVACY: after this, a worker's account can read ONLY their own pay, loans, advances and attendance (enforced by Firebase itself).
# Double-click on a Mac. If macOS blocks it: right-click > Open. To go back, double-click deploy-notifications.command (it publishes the normal rules).
cd "$(dirname "$0")" || exit 1
echo "=== Publishing STRICT privacy rules to lk-salary ==="
if ! command -v firebase >/dev/null 2>&1; then echo "Firebase tools are missing. Double-click deploy-notifications.command first (it installs them)."; read -r -p "Press Enter to close"; exit 1; fi
firebase deploy --only firestore:rules --config firebase.strict.json --project lk-salary
echo; echo "Done. Test: sign in on a phone as a worker; the app should work normally. If a worker sees empty screens or 'No permission', run deploy-notifications.command to go back and tell me."
read -r -p "Press Enter to close"
