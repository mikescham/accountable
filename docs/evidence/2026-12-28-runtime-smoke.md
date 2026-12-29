# Runtime smoke evidence

- Date: 2026-12-28. Linux, Node 26.15.1, Python 3.12.12, Chromium `/usr/bin/chromium`, test timezone UTC.
- Source: `df49dde45d560400ed723edde55425668e69de7f` plus the uncommitted runtime scaffold, tests and documentation shown by `git status` at this increment. No application checkpoint has been committed, at the user's request.
- `npm test`: exit 0; Vitest 1, pytest 4, Playwright 1 passed. The browser test starts the two local services, loads the placeholder and requests `/api/health` through the Vite proxy. Test orchestration uses a temporary database path, but persistence does not yet exist, so this does not prove isolation of real database writes. The first run failed because pytest could not import the backend and the sandbox denied loopback binding; the import configuration was corrected and the successful run used loopback access outside the sandbox.
- `npm run build --workspace frontend`: exit 0 after adding Node type definitions. Initial build failed due to missing Node types.
- `backend/tests/test_config.py`: tests explicit test path, rejects the default working path, and checks a separate sentinel while resolving a test path. This does not prove that future database code uses that path.
- These are partial cases for ENV-01, ENV-03, ENV-04, QA-01 and QA-02; none of those grouped requirements is verified. Failure propagation, working-database isolation with real persistence, controlled clock, clean shutdown across platforms and the remaining browser scenarios still need proof.
