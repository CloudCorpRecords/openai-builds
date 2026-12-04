# Recorded fixtures

These JSON files are real responses from the public GitHub API for the user `CloudCorpRecords`, recorded on 2026-12-03:

- `user.json`: `GET /users/CloudCorpRecords`
- `repos.json`: `GET /users/CloudCorpRecords/repos?per_page=100&sort=updated`
- `events.json`: `GET /users/CloudCorpRecords/events/public?per_page=30`

They exist so the app can be verified end to end even when the unauthenticated GitHub rate limit (60 requests per hour per IP) is exhausted on the network the tests run from, which happens often on shared egress IPs. `fixture-test.mjs` serves them from a local stub and runs the MCP client checks against the server pointed at the stub through `GITHUB_API_BASE`.

The app itself never uses fixtures and never uses a key: in normal operation it reads the live public GitHub API without authentication. The fixtures are test scaffolding only. To re-record them, call the same three endpoints and replace the files.
