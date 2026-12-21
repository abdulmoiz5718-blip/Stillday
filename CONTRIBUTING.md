# Contributing

Use fictional data for examples, tests, screenshots and issues. Avoid personal medical details and identifying information.

1. Create a short-lived branch for one change.
2. Keep asset URLs relative so deployment works under a GitHub Pages project path.
3. Add a test for changes to dates, ratings, validation or statistics. Render user input as plain text.
4. Run `npm test` and the relevant [manual checks](docs/TESTING.md).
5. Explain what changed and which checks passed in the pull request. Flag any new network access, storage or safety implications explicitly.

Discuss changes to data collection or clinical claims before implementation. Do not report sensitive defects with real user data in a public issue.
