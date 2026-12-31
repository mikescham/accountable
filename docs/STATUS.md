The product specification is now the current source of product behavior in `docs/spec.md`. The original MVP change intent and plan are retained in `docs/changes/mvp/` as change history.

## Dark mode implementation

Implemented the [dark mode plan](changes/dark-mode/plan.md) in phased work: captured light baselines; added browser-local preference initialization and a shared accessible toggle; centralized light and dark colors in CSS tokens and themed charts, forms, tables, dialogs, messages, cards and previews; then added unit and end-to-end proof. Saved dashboard and pipeline screenshots at both desktop sizes in [dark mode evidence](changes/dark-mode/evidence.md). A real Chromium profile restart retained both dark and light choices. `npm run check` passed with 37 frontend tests, 187 Python tests and 34 browser tests, including both-mode accessibility audits. The pre-existing light chart value labels remain at 3.95:1 contrast on white; preserving their appearance conflicts with the 4.5:1 normal-text target and is recorded in the evidence.

Re-ran `npm run check` on December 31, 2026: all gates passed with the same test counts. Refreshed the eight requested Playwright screenshots at both desktop sizes using disposable seeded data; details are in the dark mode evidence.

## Dark mode intent

Created [the dark mode implementation plan](changes/dark-mode/plan.md) with files that change, phased work, risks, and unit/browser proof. It covers centralized tokens, browser-local persistence, full-interface coverage, contrast and light-mode regression review, and screenshot evidence. This increment changes documentation only; implementation and its planned verification have not started.

Created [the dark mode intent](changes/dark-mode/intent.md) with the requested scope, constraints, and success criteria and reviewed it against `docs/spec.md`. Clarifications are incorporated: the toggle belongs in the persistent navigation bar, the choice persists per browser across reloads and browser restarts, and the dark palette is left to design judgment with alternatives to Midnight permitted where needed. Implementation has not started.

Updated `docs/spec.md` to describe the product after dark mode is merged, using the brand skill's dark surfaces and Sea Mist text. The specification covers theme behavior, centralized color tokens, accessibility, full-page coverage, persistence testing and screenshot evidence. The application has not yet been changed. Contrast review remains necessary: the base white-on-Cerulean and white-on-Raspberry pairings fall below 4.5:1 for normal text; dark-mode tokens must adjust these pairings, and any existing light-mode use must be assessed against the requirement to preserve its appearance.

## Quality checks

Added `npm run check` for frontend formatting, ESLint rules, TypeScript, backend Ruff formatting and lint (including complexity), backend `ty`, gitleaks, and all test suites. `npm run check:quick` runs the same checks without Playwright, and `npm run format` fixes frontend and backend formatting. Frontend Vitest line coverage and backend pytest coverage each require at least 80%. On 2026-12-30, `npm run check` passed: 31 frontend tests at 80.04% line coverage, 187 Python tests at 97.24% coverage, and 28 Playwright tests. ESLint reported one React Hooks informational warning for TanStack Table's non-memoizable `useReactTable()` API; pytest reported the Starlette/httpx deprecation warning.

GitHub Actions runs one `check` job on every branch push. It scans the checked-out repository with Gitleaks before installing Node and uv, then runs `npm run check` with the runner's Google Chrome. CI uses Playwright's HTML reporter so the report can be uploaded when the check fails.

Lefthook now formats staged frontend and Python files before pre-commit lint, type checks and gitleaks. Codex project hooks run `npm run check:quick` at turn end, allowing one repair continuation, and block edits to `.env`. The pre-commit hook passed with a staged fixture; the Codex stop hook passed the quick check and its one-retry behavior was verified with a simulated failure. The `.env` hook rejected an `.env` patch while allowing `.env.example`.

## Review findings resolved

- Cross-origin forms can invoke bodyless archive and restore endpoints.
- SQLite journal and WAL sidecars for the working `.sqlite3` database are not ignored by Git.
- Pipeline organizations and recent-activity subjects lack archived labels.
- Editing an activity truncates its occurrence timestamp to the minute.

Browser mutations now require a custom request header when an Origin is present; external preflights are not granted. SQLite sidecars are ignored, archived states are shown on pipeline cards and recent activity, and activity edits preserve an unchanged occurrence timestamp. Regression tests cover the request guard, pipeline archive data and label, recent-activity label, and timestamp preservation. On 2026-12-29, `npm test` passed with local networking enabled: 1 runner test, 10 frontend tests, 187 Python tests, and 28 browser tests. The frontend production build also passed. The sandboxed Python test client stalled during async thread setup; the suite passed outside the sandbox.

The product requirements and design are documented in `docs/spec.md`, including the problem statement, HTTP API contract, testing strategy, and measurable quality gates. Contact and deal organizations are fixed after creation; a person at a different organization gets a new contact record. Runtime, persistence, API, and the five-section interface are implemented; acceptance evidence is still being completed.

The MVP implementation plan is documented in [docs/changes/mvp/plan.md](changes/mvp/plan.md), with proposed file changes, ordered phases, risks, and proof through unit, API integration, end-to-end, and manual acceptance checks. It includes requirement traceability, evidence gates, source checkpoints, and interruption recovery. [docs/changes/mvp/traceability.md](changes/mvp/traceability.md) contains the initial requirement register and mapping of the original intent criteria. The current runtime scaffold and its partial smoke evidence are recorded below.

Schema migrations are explicit in the spec, stack, plan, and register (`MIG-01`–`MIG-05`). Alembic precedes sample data: new databases migrate then seed once; existing databases upgrade while preserving data. Migration runner, consistent backups, compatibility checks, failure markers, and automated upgrade/recovery tests exist. A complete manual matching-revision recovery rehearsal remains open.

The approved archive changes are reflected in the product specification and the MVP change records. Archived Won deals remain in monthly won counts/revenue while leaving active pipeline views. Existing activities remain independently manageable under archived subjects, and their active unfinished follow-ups remain actionable. Restore preserves business state and archived links; restored deals append to their unchanged stage without a stage event. Confirmation wording and planned unit/API/component/browser cases now cover these rules. The previous exclusion of archived wins from historical metrics is superseded.

## Documentation organization

- `docs/spec.md` describes the product as it stands and is the first document for agents to read.
- `docs/STANDARDS.md` is the standards reference for changes and review.
- Change-specific intent and plans live in `docs/changes/<branch name>/`; MVP intent, plan, and traceability records are in `docs/changes/mvp/`.
- `AGENTS.md` directs agents to read only the current change folder.
- `docs/REVIEW.md` requires reviewers to flag code that the product specification does not describe.

## Development handoff

- **Cross-column placement and record styling:** Pipeline drags now show a target-column insertion placeholder while preserving the floating card preview; Playwright verifies that the hovered card shifts before drop and that the drop inserts at that position. Organizations, Contacts, and Deals lists have clearer headings, aligned action cells, alternating rows, status/stage badges, and Edit/Archive icons. Organization details use a second Relationships panel. Reviewed all three lists and an organization detail at 1280px in Playwright with no page-wide overflow or clipped actions.

- **Navigation and drag preview:** Added the five Flow navigation icons. Pipeline dragging now keeps a card preview above the board while crossing columns; a Playwright check asserts the preview remains visible before dropping. [1280px drag screenshot](evidence/2026-12-29-pipeline-cross-column-drag-1280.png). The sample cards moved during manual browser inspection were returned to their original stages and order.

- **1280px dashboard mockup review:** Moved the dashboard title/date and Add deal action into the left column so the Follow-ups panel aligns with them; removed the eyebrow; visually hid exact chart data lists while retaining them for assistive technology; styled overdue headings and dates in Raspberry; shortened follow-up dates and displayed chart values on the charts. Playwright captures: [Flow mockup](evidence/2026-12-29-dashboard-mockup-1280.png) and [running dashboard](evidence/2026-12-29-dashboard-app-1280.png). The app shows the current local date and its live data, so those values differ from the June 2026 static mockup.

- **Flow visual review:** Compared the running dashboard and pipeline with the selected mockups in Playwright at 1440×900 and 1280×800. Updated the shared stage funnel, summary cards, pipeline overview, add-deal action, and board styling. The screenshots show the working database, whose values and dates differ from the static mockup: [dashboard](evidence/2026-12-29-flow-dashboard-1440.png), [pipeline](evidence/2026-12-29-flow-pipeline-1440.png), [dashboard at 1280](evidence/2026-12-29-flow-dashboard-1280.png), and [pipeline at 1280](evidence/2026-12-29-flow-pipeline-1280.png).

- **Test runner update:** `npm test` continues through suite startup errors and returns failure for any failed suite. The archived-deal browser test now waits for the asynchronous save. The full run passed: 1 runner test, 9 Vitest tests, 185 pytest tests, and 28 Playwright tests; see [output](evidence/2026-12-29-npm-test.log). The run required local networking outside the restricted sandbox.

- **Current increment:** Phase 6 acceptance and operating evidence. Phases 1–5 have substantial implementation, with current automated checks for the migration lifecycle, API, workflows, and browser interaction. The grouped register has not yet passed its exhaustive case gate; see [workflow evidence](evidence/2026-12-28-workflow-increment.md).

Accountable requires Node 24 or newer, Python 3.12, uv and an installed Chromium or Google Chrome. Install dependencies with `npm install` and `uv sync`; then `npm run dev` starts the app at `http://127.0.0.1:5173`. `npm test` runs the current runner, Vitest, pytest, and browser suites; set `CHROMIUM_PATH` if the browser is not in a standard location. `npm run seed` resets sample data explicitly. The frontend and API provide the planned CRM workflows, while the complete acceptance and platform checks remain open.

- **Active increment:** Phase 6, `QA-01`–`QA-06`, `MIG-01`–`MIG-05`, `VIS-01`–`VIS-05` and the eight intent criteria: run current acceptance checks, audit missing cases, and keep evidence tied to the dirty source tree. The user will make commits, so no agent checkpoint commits will be created.

- **Browser prerequisite amendment:** the user authorized installed Chromium or Google Chrome for Playwright. Chromium is available at `/usr/bin/chromium` on this Linux environment. The runtime browser smoke test passed. The plan, spec, stack and `QA-01` register entry reflect this change.
- **Implementation preparation:** the register contains a section-level source mapping and Phase 1 case inventory. Python 3.12 is installed under `~/.local/share/uv/python/`; Node is v26.15.1 and uv is 0.13.13. No commits were made, per user instruction.

- **Current phase:** Phase 6 acceptance, with code from Phases 1–5 present. The complete requirement register has not been audited against the delivered code. No grouped requirement or phase is claimed verified; missing case enumeration, the complete manual walkthrough, macOS/Windows, and a full matching-revision recovery rehearsal remain open.
- **Source baseline:** `df49dde45d560400ed723edde55425668e69de7f` plus uncommitted implementation. This commit is a design baseline, not a verified application checkpoint. No implementation checkpoint exists yet; see the [source hash manifest](evidence/2026-12-29-source-sha256.txt) for a content snapshot of source and tests.
- **Modified/untracked:** `docs/STATUS.md`, `docs/changes/mvp/traceability.md`, `docs/evidence/`, `alembic.ini`, root package/lock and Python project/lock files, `backend/`, `frontend/`, `scripts/`, `e2e/`, and `playwright.config.ts`. Inspect `git status` on resumption.
- **Next action:** enumerate and fill uncovered API/component/browser Proof cases, conduct the action-by-action salesperson walkthrough and manual recovery rehearsal, and verify macOS/Windows where those systems are available. The migration runner uses a read snapshot for backup, then upgrades the same SQLite snapshot to a writer so a competing WAL commit fails the migration; application processes hold a file lock.
- **Decisions:** keep the MVP plan with its change records at `docs/changes/mvp/plan.md`; use stable requirement IDs and evidence tied to revisions; never treat planned tests as delivered functionality. Preserve the selected Flow design. Use Alembic revisions for schema changes, keep seed/reset separate, and recover failed upgrades from validated backups with matching code rather than assuming reversible downgrades.
- **Validation:** the latest `npm test` run exited 0 with 1 runner, 9 Vitest, 185 pytest and 28 Playwright tests at 1280×800 with a fixed UTC test time. A focused API run passed all 31 cases after adding the query/route matrix; a focused lists run passed all 8 including the 101-record pagination boundary. The expanded 1440×900 browser suite independently passed all 28 cases before the latest focused dashboard extension, which also passed at that width. Automated axe checks pass at both desktop sizes. A separate scale probe met the two-second first-visible-item threshold on this Linux machine; the full usability gate remains open. The frontend production build passed with an 846.82 kB chunk warning. See [workflow evidence](evidence/2026-12-28-workflow-increment.md), [current acceptance evidence](evidence/2026-12-29-acceptance.md), [runtime evidence](evidence/2026-12-28-runtime-smoke.md), and [schema evidence](evidence/2026-12-28-initial-schema.md).
- **Environment:** development uses loopback ports 5173/8000; browser tests use 15173/18000 and a temporary database path. The working database defaults to `data/accountable.sqlite3`; no working database was created during these tests. No services are currently running.
- **Blockers/gaps:** no implementation blocker has been established. macOS and Windows verification and a full matching-revision recovery rehearsal remain pending. A copied-workspace lockfile rehearsal passed, but no Git implementation checkpoint or off-machine source/working-data backup has been established by this task.
- **Next checkpoint update:** record the active requirement IDs, modified files, exact next action, last verified revision/evidence, test commands/results, and any process/database details after each meaningful increment.

**Flow is the selected MVP design.** Use the following references for implementation. Summit and Press remain in `docs/mockups/` for comparison.

| Screen    | Flow mockup                         | Playwright screenshot             |
| --------- | ----------------------------------- | --------------------------------- |
| Dashboard | [HTML](mockups/flow-dashboard.html) | [PNG](mockups/flow-dashboard.png) |
| Pipeline  | [HTML](mockups/flow-pipeline.html)  | [PNG](mockups/flow-pipeline.png)  |

The mockups use the same sample data as of June 12, 2026. The pages work offline with the styles, illustration and fonts in `docs/mockups/`. Navigation between the two screens and the expandable Won list work. CRM actions are static. Playwright checked both screens at 1280×800 and 1440×900 and captured the full pages at 1440 pixels wide.

## Database and recovery notes

The default working file is `data/accountable.sqlite3`. On first start the current migration chain runs before sample initialization; later starts retain the data. Stop the app before `npm run seed`: the command acquires the same exclusive application lock and replaces the dataset transactionally. It is the explicit reset operation. The two current schema revisions are `71e8e32999d3` and `b2a7fdb87231`; a supported upgrade writes a validated SQLite backup and JSON manifest under `.accountable-backups/` next to the database before schema changes. Those files remain local and are ignored by Git. A migration failure marker named `<database>.migration-failed.json` blocks subsequent startup.

For recovery, first stop every Accountable process. Preserve the failed database, its `-wal` and `-shm` sidecars, the failure marker, backup, and manifest together in a separate diagnostic directory. Inspect them before changing anything: a backup taken before a competing write may not contain that later write even when migration was blocked. Do not automatically overwrite the failed database or run the seed command. Identify the backup's source schema revision and the code revision recorded in the manifest; select the matching application version and preserve any uncommitted code separately. On a disposable copy, use SQLite's backup API to restore the validated backup, check `PRAGMA integrity_check`, and compare record IDs, links, history and ordering to the preserved material. Only after deciding which copy contains the data to retain should the stopped working database be replaced. Move aside all old database sidecars along with the old database before restoring; never leave stale sidecars alongside a restored main file. Keep the original failure marker and diagnostics. A code rollback alone does not restore the database. If the failure occurred during first initialization and no backup exists, preserve and inspect that database before deciding whether it is safe to initialize a new one.

The automated interruption test exercises marker creation and backup restoration on disposable data, but the complete manual recovery rehearsal with a separately restored matching code revision has not yet been performed. macOS and Windows recovery and command behavior are untested.

The Deploy harness improvement step is documented in `docs/IMPROVE.md` and referenced from `AGENTS.md`.
