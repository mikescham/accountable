The MVP intent has been clarified with the user in `docs/intent.md`: one salesperson on a team, hundreds of records, equal priority for follow-ups, contacts and pipeline, required matching links, archiving instead of hard deletion, and actual close dates set by stage changes.

The MVP requirements and design are documented in `docs/spec.md`, with concerns and decisions at the top, an HTTP API contract, a testing strategy, and measurable MVP quality gates. Contact and deal organizations are fixed after creation; a person at a different organization gets a new contact record. Implementation has not yet started.

The implementation plan is documented in [docs/plan.md](plan.md), with four sections covering proposed file changes, six ordered phases, risks, and proof through unit, API integration, end-to-end, and manual acceptance checks. It now includes requirement traceability, evidence gates, source checkpoints, and interruption recovery. [docs/traceability.md](traceability.md) contains the initial requirement register and mapping of all eight intent success criteria. This milestone is documentation only; no application code or tests have been written or run.

Schema migrations are now explicit in the spec, stack, plan, and register (`MIG-01`–`MIG-05`). Phase 2 will introduce Alembic before sample data: new databases migrate then seed once; existing databases upgrade while preserving data. The plan includes consistent backups, compatibility checks, failure handling, restoration with matching code, and unit/integration/browser migration tests. No migrations or backups have been created or executed yet.

The approved archive changes are reflected in the intent, spec, plan, and existing traceability IDs. Archived Won deals remain in monthly won counts/revenue while leaving active pipeline views. Existing activities remain independently manageable under archived subjects, and their active unfinished follow-ups remain actionable. Restore preserves business state and archived links; restored deals append to their unchanged stage without a stage event. Confirmation wording and planned unit/API/component/browser cases now cover these rules. The previous exclusion of archived wins from historical metrics is superseded.

## Development handoff

- **Browser prerequisite amendment:** the user authorized installed Chromium or Google Chrome for Playwright. Chromium is available at `/usr/bin/chromium` on this Linux environment. No browser test has run. The plan, spec, stack and `QA-01` register entry reflect this change.
- **Implementation preparation:** Phase 1 cases for `ENV-01`–`ENV-04` and `QA-01`/`QA-02` are enumerated in the register but remain unimplemented and unverified. The source-to-register audit is not complete. Next: finish the section-by-section audit, then scaffold Phase 1 and its proof tests in plan order. Python 3.12 is installed under `~/.local/share/uv/python/`; Node is v26.15.1 and uv is 0.13.13. No services or databases were started. No commits were made, per user instruction.

- **Current phase:** planning complete; implementation phases 1–6 have not started. The register has 70 requirement groups: 70 planned, 0 in progress, 0 implemented, 0 verified, and 0 blocked. Individual acceptance cases still need enumeration before each group is implemented.
- **Source baseline:** `743b7ffc67443c340e541945e6d6f3a67b0ef00b` (`Design: mockup chosen`). This is a design baseline, not a verified application checkpoint. No implementation checkpoint exists yet.
- **Pending documentation:** `docs/plan.md` and `docs/traceability.md` are new files; `docs/STATUS.md`, `docs/intent.md`, `docs/spec.md`, and `docs/TECH_STACK.md` are modified. Changes after the source baseline document migration requirements and the approved archive behavior. Planning changes are not committed. Inspect the current Git diff/status on resumption because this note may become stale.
- **Next action when implementation is authorized:** audit source requirements against the register, enumerate Phase 1 acceptance cases, then scaffold runtime and isolated test orchestration for `ENV-01` through `ENV-04` and `QA-01`/`QA-02`. The current instruction remains documentation only.
- **Decisions:** retain the plan's current location at `docs/plan.md`; use stable requirement IDs and evidence tied to revisions; never treat planned tests as delivered functionality. Preserve the selected Flow design. Use Alembic revisions for schema changes, keep seed/reset separate, and recover failed upgrades from validated backups with matching code rather than assuming reversible downgrades.
- **Validation so far:** documentation checks cover the four plan sections, all local links, 70 unique requirement IDs and their references, all eight intent crosswalk entries, migration/archive coverage, superseded archive-metric wording, and whitespace. Application tests, migrations, and recovery rehearsal have not run.
- **Environment:** no application services or test databases were created by this planning work. Runtime ports, database paths, and dependency versions must be recorded when implemented.
- **Blockers/gaps:** no implementation blocker has been established. Platform verification and recovery rehearsal remain pending; no off-machine source backup or working-data backup has been established by this task.
- **Next checkpoint update:** record the active requirement IDs, modified files, exact next action, last verified revision/evidence, test commands/results, and any process/database details after each meaningful increment.

**Flow is the selected MVP design.** Use the following references for implementation. Summit and Press remain in `docs/mockups/` for comparison.

| Screen | Flow mockup | Playwright screenshot |
| --- | --- | --- |
| Dashboard | [HTML](mockups/flow-dashboard.html) | [PNG](mockups/flow-dashboard.png) |
| Pipeline | [HTML](mockups/flow-pipeline.html) | [PNG](mockups/flow-pipeline.png) |

The mockups use the same sample data as of June 12, 2026. The pages work offline with the styles, illustration and fonts in `docs/mockups/`. Navigation between the two screens and the expandable Won list work. CRM actions are static. Playwright checked both screens at 1280×800 and 1440×900 and captured the full pages at 1440 pixels wide.
