# Stillday privacy and storage

Stillday is an unmonitored wellness prototype. It does not diagnose conditions, detect emergencies or send alerts. Use fictional entries for testing. Support information is available without signing in.

## What is stored

Google sign-in is required to use the tracker. Firebase Authentication handles the account identifier and Google profile information including name and email. Stillday uses the display name in the greeting. The site host, Google and Firebase may receive connection information such as an IP address.

The app encrypts these records in the browser before writing them to Cloud Firestore in Mumbai, India.

- Daily mood, anxiety, optional sleep, topics, interest and date
- Journal titles, text and dates
- Completed one-minute breathing sessions
- The chart period preference

Charts and insights are computed locally. The app does not upload unfinished journal drafts. The old session-only version had no persistent records to migrate. No sample entries are imported.

## What encryption covers

A separate Stillday passphrase protects a random account key. The application never sends the passphrase or unwrapped key to Firestore. Google account details are handled separately from this encryption. Firebase can see metadata including account IDs, opaque document IDs, record counts, sizes and write times. Firestore rules limit client access to the corresponding Google user. Project administrators can access stored ciphertext and account data.

Keys and unlocked entries remain in memory while the app is open. Authentication uses browser session storage where available. Signing out locks this tab and leaves saved entries in Firestore. Sign out on every device you use. Refreshing also requires the passphrase again. Save it somewhere safe. Losing it means losing access to the contents, even if you still have your Google account.

Anyone with access to the unlocked page, malicious scripts or browser extensions could see the contents. Use a trusted device and browser. Other apps hosted on the same origin can share browser storage. Use a dedicated origin before wider rollout. This prototype has not had an independent security review.

## Retention and control

A connection is required to save. Reload and unlock to retrieve changes from other devices. Updating a check-in replaces that day's record. Editing a journal entry replaces its contents. Delete an entry through **Journal → Edit → Delete entry**. Other records persist until removed from Firestore. There is no automatic expiry or built-in full account deletion. Removing a Google sign-in alone does not remove Firestore documents. No paid scheduled backups have been configured.
