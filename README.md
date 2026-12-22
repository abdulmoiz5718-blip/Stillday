# Stillday

[Open Stillday](https://abdulmoiz5718-blip.github.io/Stillday/) to check in, keep a journal, compare sleep and anxiety ratings, and take guided breathing breaks.

![Illustration of the Stillday sunrise over a hillside cabin](hills.svg)

## Getting started

1. Select **Continue with Google**. The tracker requires an account. **Get support** remains available on the sign-in screen.
2. Create a separate passphrase of at least 15 characters. Save it securely. Losing it means losing access to your encrypted records.
3. Select a mood on **Home** to record today's check-in. **Insights** shows your history and the selected period. Use **Journal** to add, edit or delete entries.
4. Wait for save confirmation before leaving. Use the account button to sign out. To see changes from another device, refresh and unlock with the same passphrase.

This unmonitored prototype is for evaluation with fictional entries. See [Privacy and storage](PRIVACY.md).

## How the comparison works

Mood runs from 1 (rough) to 5 (great). Anxiety runs from 1 (very calm) to 5 (very anxious). Each local calendar date has one check-in. Editing today's check-in replaces it.

For the selected period, the app pairs each anxiety rating with the previous night's reported sleep. It skips missing sleep values, computes the mean sleep duration and splits the nights into two groups. Each group needs at least two entries.

| Example nights | Sleep | Anxiety ratings | Mean anxiety |
| --- | --- | --- | --- |
| Below the 6-hour mean | 5 h, 5 h | 4, 5 | 4.5 / 5 |
| At or above the mean | 6 h, 8 h | 3, 1 | 2.0 / 5 |

This comparison describes your saved entries. It cannot show that sleep caused a change in anxiety. The app does not use AI, infer depression, calculate clinical risk or read the journal for signals.

## Firebase setup

Use a separate Firebase project and test account for development. Never enter personal records in tests.

1. In the [Firebase console](https://console.firebase.google.com/), register a web app and enable **Authentication → Sign-in method → Google**.
2. Under **Authentication → Settings → Authorized domains**, add the hosting domain without a path. For this repository it is `abdulmoiz5718-blip.github.io`. For local development, explicitly add the local hostname you use.
3. Set `window.stilldayFirebaseConfig` in `firebase-config.js` to the public web configuration object with `apiKey`, `authDomain`, `projectId` and `appId`. Never publish an OAuth client secret, admin key or service account file.
4. Create the default Standard Firestore database in production mode. Review and publish [firestore.rules](firestore.rules) under **Firestore → Rules**. A GitHub Pages deployment does not deploy these rules. Do not overwrite unrelated rules in a shared project.
5. Test unauthenticated, wrong-account and same-account access before using the app. Serve it over HTTPS or localhost.

## Storage design

Each account has an immutable header at `vaults/{uid}` and encrypted documents under `items/{id}`. Web Crypto derives a wrapping key with PBKDF2-SHA-256, 600,000 iterations and a fresh 16-byte salt. AES-256-GCM protects the random 32-byte seed and records. HKDF separates the encryption and document naming keys. Each encryption uses a new random 12-byte IV and authenticates the version and document path. Check-in and preference identifiers use HMAC-SHA-256. Other record identifiers are random.

The app reads all records on unlock, one document per item. Consider pagination before scaling. Transactions check the previous IV to reject stale edits. Rules enforce owner and field constraints. They cannot prove how a custom client produced its bytes. See [vault.js](vault.js) and [account.js](account.js).

## Development

Serve the repository root using Python 3.

```sh
python -m http.server 8000 --bind 127.0.0.1
```

Open [localhost on port 8000](http://127.0.0.1:8000). Stop the server with Ctrl+C.

### Tests

With Node.js 22 or newer and npm installed, run the following from the repository root. No package installation is required.

```sh
npm test
```

The tests cover model behavior, syntax and the encrypted record lifecycle using Web Crypto with an in-memory transport. Test signed-in operations separately against Firebase before inviting users.

## Publish on GitHub

Create an **empty** repository named `stillday` on [GitHub](https://github.com/new). Leave its README, license and .gitignore options unselected. Replace `YOUR-USERNAME` below with your GitHub username. Run these commands from the extracted folder containing this README.

```sh
git init -b main
git add .
git status --short
git commit -m "Add Stillday wellness prototype"
git remote add origin https://github.com/YOUR-USERNAME/stillday.git
git push -u origin main
```

Review the staged files before committing. Keep real journal entries, screenshots with personal data and credentials out of the repository.

To publish the demo, open **Settings → Pages**, choose **Deploy from a branch**, select **main** and **/(root)**, and save. All required app files currently sit at the repository root, matching the references in `index.html`. The `.nojekyll` file lets Pages serve the static files directly. Use the URL GitHub displays after deployment. See [GitHub Pages publishing sources](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site).

## Contributing and licensing

See [Contributing](CONTRIBUTING.md) for the review checklist. This version does not grant an open-source license. The repository owner can choose a license before inviting reuse.
