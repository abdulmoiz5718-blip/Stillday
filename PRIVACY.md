# Privacy and safety

Use fictional data. Stillday is a demonstration and has no clinical validation.

## What happens to an entry

- The page stores ratings, sleep duration, topics, interest and journal text in JavaScript memory. The demo includes fictional records in the source.
- The app does not intentionally persist personal entries to local storage, cookies, a database or a backend. Reloading creates fresh demo data. Removing samples preserves entries you wrote or edited.
- No code in this version reads device sensors, contacts, messages, location or health accounts. It sends no check-in or journal data to a model or analytics service.
- A web host can receive normal requests for the page and its assets. Other people with access to your device, browser features or extensions may see what you enter. An open tab has no passcode or privacy lock.

## Optional Google sign-in

Guest use needs no account. When you open sign-in or return to an authenticated tab, the app loads Firebase Authentication from Google. Google and Firebase can receive ordinary connection details. If you proceed, Firebase creates or retrieves an account with your Google identifier and basic profile information, including your name and email. Stillday displays your Google name. It does not send journal entries, mood history or sleep records to Firebase.

Firebase keeps the account after sign-out. The web app uses tab session storage for authentication, with a memory-only fallback. Signing out clears the session's entries and returns to guest mode. Signing out of Stillday does not sign you out of Google. Closing a tab or refreshing does not delete the Firebase account. Use a dedicated web origin for a production deployment because other pages on the same origin can access browser storage.

## Support prompts

A low mood rating (1 or 2), a high anxiety rating (4 or 5), or reduced interest opens optional support choices after a check-in. These interface rules have no clinical meaning. The absence of a prompt does not indicate that someone is safe. The journal is never analysed.

The Get support button displays suggestions for contacting a trusted adult or professional. The app cannot send a message, call emergency services or reach a caregiver. If someone may be in immediate danger, contact local emergency services and a trusted adult now.

## Before any real-world use with minors

Involve qualified youth mental health professionals and young people in design review. Review consent, safeguarding, accessibility, data retention and local requirements before collecting real information. Define who responds to safety concerns and how. Evaluate any future predictive model independently before making performance claims.
