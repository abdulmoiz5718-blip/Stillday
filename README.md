# Stillday

**A daily mood check-in and reflection journal for teens.** Stillday is a browser prototype for exploring how mood, anxiety and sleep change together. Open `index.html` to try it. Guest mode requires no setup. On the hosted version you can optionally sign in with Google.

![Illustration of the Stillday sunrise over a hillside cabin](hills.svg)

> **Demo only.** Use fictional entries. The demo starts with 13 fictional check-ins and two sample notes. Entries live in the open page and disappear on reload. Nobody monitors this app or receives alerts.

## Try it in one minute

1. Choose a face on **Home**. Set an anxiety rating and optionally record sleep, topics and interest in everyday activities.
2. Open **Insights** and switch between 7 and 14 days. Choose a chart point or use the daily ratings selector to see the values.
3. Open **Journal** and add, edit or delete a fictional note. Try the guided breathing exercise on Home.
4. Select **Sample data** and then **Remove sample data**. Your own entries stay in this session. **Clear all session data** starts a blank session. Refreshing restores the original demo.

## How the comparison works

Mood runs from 1 (rough) to 5 (great). Anxiety runs from 1 (very calm) to 5 (very anxious). Each local calendar date has one check-in. Editing today's check-in replaces it.

For the selected period, the app pairs each anxiety rating with the previous night's reported sleep. It skips missing sleep values, computes the mean sleep duration and splits the nights into two groups. Each group needs at least two entries.

| Example nights | Sleep | Anxiety ratings | Mean anxiety |
| --- | --- | --- | --- |
| Below the 6-hour mean | 5 h, 5 h | 4, 5 | 4.5 / 5 |
| At or above the mean | 6 h, 8 h | 3, 1 | 2.0 / 5 |

This comparison describes the entries, including any remaining sample data. It cannot show that sleep caused a change in anxiety. The app does not use AI, infer depression, calculate clinical risk or read the journal for signals.

## Google accounts

The first successful Google sign-in creates a user in Firebase Authentication. Returning users sign in with the same Google account. The greeting uses Google's display name. Only authentication uses Firebase. Check-ins and journal entries remain temporary, including for signed-in users.

To configure a new deployment:

1. In the [Firebase console](https://console.firebase.google.com/), register a web app and enable **Authentication → Sign-in method → Google**.
2. Under **Authentication → Settings → Authorized domains**, add the hosting domain without a path. For this repository it is `abdulmoiz5718-blip.github.io`. For local development, explicitly add the local hostname you use.
3. Set `window.stilldayFirebaseConfig` in `firebase-config.js` to the public web configuration object with `apiKey`, `authDomain`, `projectId` and `appId`. Never publish an OAuth client secret, admin key or service account file.
4. Serve via HTTPS or localhost. Opening the page directly from disk or leaving the configuration empty keeps it in guest mode.

## Development

Use a current browser with native HTML dialog support. The app uses plain HTML, CSS, JavaScript and local SVGs. Double-click `index.html` or serve the repository root locally with Python 3.

```sh
python -m http.server 8000 --bind 127.0.0.1
```

Open [localhost on port 8000](http://127.0.0.1:8000). Stop the server with Ctrl+C.

### Tests

With Node.js 22 or newer and npm installed, run the following from the repository root. No package installation is required.

```sh
npm test
```

The test command checks the UI script's syntax and runs the model tests. Run the command from the repository root.

| Path | Responsibility |
| --- | --- |
| `index.html` | Entry point, navigation and modal container |
| `app.js` | Screens, events, chart rendering and breathing timer |
| `model.js` | Sample state, input validation, date handling and calculations |
| `styles.css` | Responsive layouts and reduced motion |
| `root-level SVG files` | Original local SVG illustrations |
| `model.test.js` | Dependency-free tests using Node's built-in test runner |
| `package.json` | Test command |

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

## Safety and privacy

This is a prototype for demonstrating an interface. It has no wellness data backend, wearable integration, clinical questionnaire, automatic crisis detection or emergency response. Treat the hosted site and repository as public. See [Privacy and safety](PRIVACY.md) before demonstrating it to others.

## Contributing and licensing

See [Contributing](CONTRIBUTING.md) for the review checklist. This version does not grant an open-source license. The repository owner can choose a license before inviting reuse.
