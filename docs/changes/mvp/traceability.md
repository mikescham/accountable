# MVP requirement register

This register connects the [MVP change intent](intent.md), current [product specification](../../spec.md), and [stack](../../TECH_STACK.md) to the [MVP implementation plan](plan.md). The intent and plan are historical change records; `docs/spec.md` describes current product behavior. The source baseline is Git revision `743b7ffc67443c340e541945e6d6f3a67b0ef00b`. Update the baseline and record affected IDs whenever the source requirements change.

Source amendment after that baseline: the user's migration clarification is now recorded in the uncommitted **Schema migrations and data upgrades** section of `docs/spec.md` and the Alembic addition to `TECH_STACK.md`. New IDs `MIG-01` through `MIG-05` trace this clarification; related existing IDs are `ENV-04`, `DATA-06`, `SEED-01`, `QA-02`, and `QA-06`. These changes clarify how existing data survives schema evolution, without changing CRM features. Record their committed source revision once available.

Approved archive amendment after that baseline: the user accepted keeping archived Won deals in historical monthly counts/revenue, independently managing existing activities under archived subjects, and preserving business state/links when restoring records, with restored deals appended to their original stage and no stage event. The earlier rule excluding archived wins from historical metrics is superseded. The MVP change intent and current spec reflect this decision. Keep existing IDs stable: affected groups include `NAV-04`, `NAV-05`, `ACT-02`, `ACT-03`, `DATA-02`, `DATA-04`, `PIPE-02`, `MET-03`, `MET-06`, and `DASH-03`; all remain planned and need the updated acceptance cases below. Record the committed source revision when available.

Browser amendment: the user authorized installed Chromium as an alternative to Google Chrome for Playwright. The plan, specification and stack now reflect this decision. `QA-01` retains its ID and remains planned; no browser verification has run.

**Current state: implementation is in progress and no complete requirement group is yet verified.** Delivery entries below record partial implementation and evidence; checks without current evidence remain open. Review the register against the source at final acceptance. The source documents remain authoritative.

## How to maintain the register

Each row has a stable requirement ID, a source section, acceptance checks, delivery phases, and proposed proof. Related checks share a row; each listed clause must pass. Before implementing a row, enumerate its cases with suffixes such as `STAGE-02.a` and `STAGE-02.b` in test cases or a manual checklist so a passing subset cannot hide omissions. For requirements referring to all fields, columns, endpoints, or platforms, enumerate the complete source-defined set in those cases.

For each row as work begins, add a delivery entry below the tables with these fields:

| Field | Required content |
| --- | --- |
| Requirement and state | ID; `planned`, `in progress`, `implemented`, `verified`, or `blocked`. Rows without a delivery entry remain planned. |
| Implementation | Actual file paths and relevant symbols/routes/components; proposed paths alone do not count as delivered code. |
| Acceptance cases | Exact test file and test name or parameterized case IDs; manual checklist IDs for visual/operational requirements. Include every clause in the row. |
| Evidence | Relative link to a retained record under `../../evidence/`, code revision/checkpoint and dirty-tree state, command/result, environment, and date. Manual evidence includes observed results and reviewer. |
| Remaining work | Failing/skipped/stale cases, blockers, decisions, and the next action. |

Tests should include the requirement ID in their name or metadata. A shared test may cover several IDs only when its assertions prove each one. Update the register with code and tests in the same increment. Reopen affected verification when requirements or implementation change. Keep superseded decisions visible; do not silently drop requirements.

Proof shorthand below refers to the detailed test lists in the plan: **B** = backend pytest unit/service checks; **A** = API/database integration checks against disposable SQLite; **F** = Vitest frontend component checks; **E1–E10** = the ten numbered browser scenarios under the plan's End-to-end tests; **M** = recorded manual/operational acceptance. Each shorthand must be replaced or supplemented by exact case links before verification. Phase numbers refer to the plan's six phases; the first builds the behavior, later phases integrate or verify it.

## Runtime, scope, and persistence

Sources: [Problem and product](../../spec.md#problem-and-product), [Data and API design](../../spec.md#data-and-api-design), [intent constraints](intent.md#constraints), and [technology stack](../../TECH_STACK.md).

| ID | Acceptance checks | Phases | Planned proof |
| --- | --- | --- | --- |
| ENV-01 | React/TypeScript/Vite frontend and Python 3.12/FastAPI backend use JSON over a local API; SQLAlchemy Core without raw SQL stores data in a local SQLite file; root npm workspace and uv dependency layout follow the stack. | 1–3 | A contract checks; M dependency/configuration review. |
| ENV-02 | One documented `npm run dev` starts both services; `npm run seed` explicitly restores sample data; commands work on Mac, Linux, and Windows with documented prerequisites; leave course README unchanged. | 1, 2, 6 | E1/E8; M each OS and documentation review. |
| ENV-03 | Local backend binds to loopback by default; frontend communicates only with its local backend; normal use after installation makes no external requests. | 1, 4, 6 | E9 network restrictions; M bindings and offline review. |
| ENV-04 | Preserve changes across browser refresh and full process restart, including schema upgrades; initialize sample data only for a new database; ordinary startup never discards data; explicit seed is the only dataset reset. | 1–3, 6 | B seed; A persistence/migrations; E8/E10. |
| ENV-05 | Deliver the five sections for one local salesperson, with equal attention to follow-ups, contacts/interactions, and pipeline/forecast; retain the explicit exclusions in intent/spec, including no sign-in, sharing, mobile/dark mode, integrations, AI, extra reports, tags/custom fields/stages, import/export, or non-USD currency. | 1–6 | M scope review and balanced workflow walkthrough. |

## Schema migrations and upgrade recovery

Sources: [Schema migrations and data upgrades](../../spec.md#schema-migrations-and-data-upgrades), [technology stack](../../TECH_STACK.md), and the intent's [persistence constraint](intent.md#constraints). These requirements were added following the user's migration clarification; none has been implemented.

| ID | Acceptance checks | Phases | Planned proof |
| --- | --- | --- | --- |
| MIG-01 | Alembic tracks the initial schema and append-only subsequent revisions; current tables and test databases come from migrations; use Core/Alembic operations without handwritten SQL; review generated candidates, data backfills, SQLite batch changes, constraints/indexes, and intended single head. | 2; every later schema change | A empty-to-head and metadata/constraint comparison; M migration review. |
| MIG-02 | Startup upgrades supported older databases before API readiness and preserves all data/history/order; current revisions are a no-op; unknown/newer or populated unversioned databases are refused unchanged rather than stamped, recreated, downgraded or seeded. | 2, 6 | B migration policy; A populated historical upgrade fixtures and compatibility failures; E10. |
| MIG-03 | New database schema migration precedes one-time samples; interrupted initialization resumes without duplicate seeding; existing database upgrades never seed; explicit reset uses current migrated schema and preserves the prior dataset on seed failure. | 2, 6 | B seed eligibility; A initialization/reset failures; E1/E8/E10. |
| MIG-04 | Before an existing-data upgrade, exclude competing access and create a consistent validated backup; record source/target revision and backup location; backup failure blocks upgrade; migration failure/interruption keeps API unavailable and retains failure/backup artifacts without blind retries. | 2, 6 | B orchestration; A contention/backup failure/interrupted migration and WAL cases; E10 failure path. |
| MIG-05 | Document and rehearse recovery with processes stopped, preservation of failed files, validated backup restoration and matching application revision; handle sidecars safely; verify records/links/history/order after restoration. No seed-based recovery or assumed lossless downgrade; test any explicitly supported downgrade. | 2, 6 | A disposable restore/data preservation; M recovery rehearsal and recorded revisions. |

## Shared navigation and record behavior

Source: [Navigation and page behavior](../../spec.md#navigation-and-page-behavior).

| ID | Acceptance checks | Phases | Planned proof |
| --- | --- | --- | --- |
| NAV-01 | Persistent navigation contains all five sections, Dashboard is the landing route, and each section has a title, primary action, loading, empty, and actionable error state. | 4, 5 | F shell/state checks; E1; M both viewports. |
| NAV-02 | Organization/contact/deal names in tables and cards open details; linked records are clickable and archived targets remain readable. | 3–5 | A detail reads; E1–E6. |
| NAV-03 | Organization/contact/deal tables have active and archived views, search, visible-direction heading sorts, add, row edit/archive, and restore for archived rows; operations apply to the whole matching dataset with bounded rendering. | 3, 4 | A lists; F table controls; E2–E4. |
| NAV-04 | Archive confirmation names the record and explains its specific effects: existing active children/follow-ups remain active; archived deals leave operational pipeline views but won history remains; archived activities leave feed/tasks. Offer Cancel/Archive; cancellation makes no mutation. | 4 | F confirmation by record kind; E2–E5/E7. |
| NAV-05 | Archived records' own fields are read-only until restored; existing activity controls remain available on archived parent pages according to each activity's own state. Linked archived records have a badge; selectors list active new links while unrelated edits preserve existing archived links. | 2–4 | B relationships/archive; F forms/timeline controls; E2–E5. |
| NAV-06 | Required fields and inline errors are clear; failed saves retain entered values and show actionable errors; form Cancel leaves data unchanged. | 4 | F validation and network failure; E2–E5. |

## Organizations, contacts, deals, and activities

Sources: [Organizations](../../spec.md#organizations), [Contacts](../../spec.md#contacts), [Deals](../../spec.md#deals), and [Records and rules](../../spec.md#records-and-rules).

| ID | Acceptance checks | Phases | Planned proof |
| --- | --- | --- | --- |
| ORG-01 | Organization table displays name, industry, website, active contact/deal counts and actions; search covers name/industry/website/notes; displayed data columns sort correctly. | 3, 4 | A lists/counts; F table; E2. |
| ORG-02 | Organization detail displays fields/notes and all linked contacts/deals, including archived links with badges, plus edit/archive actions. | 3, 4 | A details; E2. |
| CON-01 | Contact table displays name, organization, email, phone, status and actions; search covers name/organization/email/phone/job title; sort displayed data columns; active and archived views filter Lead/Qualified/Customer. | 3, 4 | A lists; F filters; E3. |
| CON-02 | Contact detail shows fields, organization, deals for which it is main contact, and newest-first direct activities plus stage events captured while it was main contact; events name the deal. Later reassignment does not rewrite history. | 2–4 | A timelines; B transitions; E3/E5. |
| CON-03 | Contact edit shows fixed organization; a person moving organizations is represented by a new contact, with duplicate names/emails allowed and original history preserved. | 2, 4 | B relationships; F edit form; E3/E4 rejected API changes. |
| DEAL-01 | Deal table displays all specified fields including expected/actual close dates; searches name/organization/main contact; sorts displayed data columns in active and archived views; late open deals are marked. | 3, 4 | A lists; F Late display; E4. |
| DEAL-02 | Deal detail shows all fields, organization/main-contact links, and newest-first direct activities and immutable stage events. | 3, 4 | A timelines; E4/E5. |
| DEAL-03 | Deal edit keeps organization read-only, permits a valid same-organization active main-contact replacement and manual probability; changing stage applies defaults while edits without stage change retain the saved/manual probability. | 2, 4 | B transitions/relationships; F form; E4. |
| ACT-01 | Both contact and deal details can log Note/Call/Email with required description and occurrence time plus optional follow-up; new subjects must be active. | 2–4 | B validation; A activities; F form; E5 on both subject types. |
| ACT-02 | Existing activities can be edited/archived/restored even when their subject is archived; archived activities must be restored before editing. Parent fields remain read-only; controls remain on its timeline. Creation/subject replacement requires an active valid subject, but restoration retains the existing archived link. Stage events have no edit/archive control or write endpoint. | 2–4 | B archive; A activity changes/timelines and rejected new links; F controls; E5. |
| ACT-03 | Done defaults false and can be changed through the API in both directions for active activities, including with archived subjects; a future follow-up may be Done. Details/dashboard actions remove tasks promptly. Archiving a subject does not complete/hide its active follow-ups; archived/completed activities stay out of task lists. Restoring an activity preserves Done/date state. | 2–5 | B dates/archive; A activity PATCH/restore; F Done; E5/E7. |

## Data invariants and stage transitions

Sources: [Records and rules](../../spec.md#records-and-rules), [Stage and close-date rules](../../spec.md#stage-and-close-date-rules), and [Data and API design](../../spec.md#data-and-api-design).

| ID | Acceptance checks | Phases | Planned proof |
| --- | --- | --- | --- |
| DATA-01 | All four editable record kinds have stable IDs, creation/update timestamps and optional archived timestamp; stage events have stable IDs/timestamps and are immutable. | 2, 3 | B schema/validation/archive; A returned records. |
| DATA-02 | Archive/restore never deletes/cascades. Restore preserves links even to archived parents, contact status, activity Done/date state, and deal stage/probability/value/expected/actual close dates. It creates no stage event or stage-default reset. Archived records' own fields reject edits until restore; active children remain independently manageable. Active lists exclude archived records. | 2–4 | B archive matrix with advanced clock/manual probability; A reads/actions; E2–E6. |
| DATA-03 | Validate every required/optional field and enum in the record table: trimmed text, optional email format, required organization/contact links, nonnegative value, integer probability 0–100, valid dates, exactly one activity subject, and system-managed actual close date. | 2, 3 | B validation field matrix; A invalid payloads. |
| DATA-04 | Contact/deal organizations cannot change after creation, even without linked deals or after restoration; errors identify the field. New links/replacement subjects must be active, and deal main contacts must belong to its organization; retained/restored archived links remain valid without restoring the linked record. | 2–4 | B relationships/archive; A rejected mutations and restore with archived parents; E3–E5. |
| DATA-05 | Store USD as integer cents; use decimal-safe arithmetic; display currency and two decimal places consistently, with full values available when charts abbreviate axes. | 2–5 | B money/metrics; A JSON; F formatting; E7. |
| DATA-06 | Database foreign keys/check constraints/indexes support integrity and common queries; backend is authoritative; failed mutations never partially apply, including multi-position moves and stage events. | 2, 3 | A constraints/rollback; B ordering failures; M schema review. |
| DATA-07 | Today's date comes from the backend computer's local calendar; event timestamps persist as UTC and render locally; date-only fields avoid UTC conversion drift. | 2–5 | B dates across midnight/DST/year changes; F date formatting. |
| STAGE-01 | New/Qualified/Proposal/Negotiation/Won/Lost default probabilities are 10/25/50/75/100/0; new deals accept explicit valid overrides; actual stage changes reset overrides; same-stage edits/reorders preserve them. | 2–5 | B all stage pairs; F form; E4/E6. |
| STAGE-02 | Entering Won/Lost sets today's local actual close date, including closed creation; Won↔Lost resets the date; reopen clears it; unchanged stage preserves it; closed deals always have a date and open deals never do. | 2–5 | B all transition/date cases; E4/E6/E7. |
| STAGE-03 | Each actual stage change records exactly one event with old/new stage, deal, occurrence time, and main contact at that change; creation/reorder create none; display it in deal/contact/recent activity views. | 2–5 | B transitions; A timelines; E5/E6/E7. |

## Pipeline

Sources: [Pipeline](../../spec.md#pipeline), [Data and API design](../../spec.md#data-and-api-design), and [Navigation and page behavior](../../spec.md#navigation-and-page-behavior).

| ID | Acceptance checks | Phases | Planned proof |
| --- | --- | --- | --- |
| PIPE-01 | Six columns follow New/Qualified/Proposal/Negotiation/Won/Lost order; active cards show name, organization, USD value, expected close date, probability bar/percentage, and Late where applicable. | 5 | F cards; E6; M Flow review. |
| PIPE-02 | Drag to any destination position, including empty columns and within the same column; persist explicit order/stage across refresh/restart; move and affected positions commit atomically. Restore appends to the unchanged stage, including Won/Lost, preserving other cards' relative order in one transaction, with no stage event. | 2, 3, 5 | B ordering/archive; A move/restore failure; E6/E8. |
| PIPE-03 | Visible keyboard/menu controls support both stage movement and position changes with visible focus and results. | 5 | F accessible controls; E6/E9. |
| PIPE-04 | Open columns show active count/value/expected revenue; Won/Lost show active count and labeled closed values; board header shows open value/expected revenue; update promptly and reconcile or roll back failed moves with an error. | 3, 5 | A pipeline; F reconciliation/rollback; E6/E7. |
| PIPE-05 | Add deal exists in every column and initializes that stage while requiring an active organization and matching active contact. | 4, 5 | F creation; E6 for every stage. |

## Metrics and dashboard

Sources: [Metric definitions](../../spec.md#metric-definitions) and [Dashboard](../../spec.md#dashboard).

| ID | Acceptance checks | Phases | Planned proof |
| --- | --- | --- | --- |
| MET-01 | Open means active New/Qualified/Proposal/Negotiation; open count/value exclude Won/Lost/archived deals everywhere. | 2, 3, 5 | B fixtures; A board/dashboard; E7. |
| MET-02 | Expected revenue rounds each open deal's value × probability / 100 to a cent before summing; dashboard, board and column calculations agree exactly. | 2, 3, 5 | B half-cent and sum-order cases; A aggregates; E7. |
| MET-03 | Historical won count/revenue includes active and archived deals currently Won grouped by actual close month; archive/restore leaves both unchanged without double counting. Exclude reopened/lost or out-of-window deals; current month plus previous five months include zero buckets. Pipeline Won column still counts active deals only. | 2, 3, 5 | B month/year boundaries and archive/restore invariance; A dashboard versus active column; E7. |
| MET-04 | Funnel sums current active open value once per deal in New/Qualified/Proposal/Negotiation order; label current state without implying historical conversion. | 3, 5 | B/A funnel fixtures; F labels; E7. |
| MET-05 | Late means active open deal with expected close before today; today, closed, and archived deals are not Late; show the marker in table and board. | 2, 4, 5 | B dates; F labels; E4/E6. |
| MET-06 | Follow-ups require an active activity, date, and Done=false regardless of archived subject/organization; overdue is before today; upcoming is today through day seven inclusive; later dates enter as time advances. Sort by date and link to subject; Done or archiving the activity removes its task; restore preserves Done/date and re-evaluates eligibility. | 2, 3, 5 | B boundary clock and parent/activity archive cases; A dashboard/actions; E5/E7. |
| DASH-01 | Dashboard shows four summary cards for open value, expected revenue, open count, and overdue tasks, alongside charts, tasks, and activity; mutations update figures without refresh. | 3, 5 | F dashboard/mutation state; E7. |
| DASH-02 | Display won-count line chart, won-USD-revenue bar chart, and current-open-stage funnel; exact values are accessible, including zero months. | 5 | F chart values; E7; M visual/readability review. |
| DASH-03 | Recent activity merges user activities and stage events newest first with subject/timestamp, excluding archived activities; Overdue/Upcoming task lists support immediate Done and owning-record links. Tasks with archived subjects stay actionable and show Archived on the subject link. | 3, 5 | A feed/tasks; F archived-subject interaction; E5/E7. |

## HTTP API

Source: [HTTP API contract](../../spec.md#http-api-contract). Enumerate every method/path and each query parameter in parameterized cases; endpoint-group coverage alone is insufficient.

| ID | Acceptance checks | Phases | Planned proof |
| --- | --- | --- | --- |
| API-01 | `/api` JSON uses stable opaque IDs, YYYY-MM-DD dates, UTC ISO timestamps, integer cents/percentages, lowercase enum values, and readable UI labels; reject client-supplied server-managed fields; return saved resources after mutations. | 2–4 | A contract/schema cases; F display. |
| API-02 | Organizations/contacts/deals/activities each support collection GET/POST, detail GET/PATCH, POST archive/restore, and readable archived details, with their specified validation/state rules. | 3 | A every resource/method/path and E2–E5. |
| API-03 | GET pipeline returns ordered active cards/totals; POST deal move accepts stage and zero-based position, clamps beyond the end, returns moved resource and affected order/totals, and distinguishes reorder from stage change. | 3, 5 | A move contract; B ordering; E6. |
| API-04 | Contact/deal timeline GET returns merged newest-first activity/events with subject/type and archived-activity filtering; archived parents remain readable; GET dashboard returns every specified summary/series/feed/task group. | 3 | A response/timeline cases; E5/E7. |
| API-05 | All collection endpoints support q/sort/direction/page/page_size/archive; page starts at 1, default size 25/max 100; allowlist sorts, apply stable ID ties, and return items/total/page/page_size with filtered count before pagination. | 3 | A query matrix, invalid queries, full-dataset search/sort. |
| API-06 | Contacts filter by status/organization; deals by stage/organization/main contact; activities by subject type/ID; active/archived filter defaults to active. | 3 | A individual and combined filters. |
| API-07 | Return 201 create, 200 reads/actions/updates, 404 unknown IDs, 422 invalid fields/queries, and 409 state conflicts; error code/message/field map stable; archive races and failed link changes leave data intact; stage events have no write API. | 3 | A errors/conflict/rollback; E4 rejected API mutations. |

## Visual design and sample data

Sources: [Visual design and accessibility](../../spec.md#visual-design-and-accessibility) and [Sample data](../../spec.md#sample-data).

| ID | Acceptance checks | Phases | Planned proof |
| --- | --- | --- | --- |
| VIS-01 | Use Flow across sections: Midnight navigation, Sea Green active tab, specified typography/spacing, dashboard summary/charts with activity/tasks at right, and pipeline summary/stage breakdown above six columns. | 4, 5 | M screenshots and comparison to both Flow mockups. |
| VIS-02 | Use specified page/panel/text treatment and exact brand palette, foreground combinations and series order; round panels without one-edge borders, restrain gradients, and darken bright small text as needed. | 4, 5 | M brand/color/contrast checklist. |
| VIS-03 | Bundle Instrument Sans, Instrument Serif and JetBrains Mono with specified roles and system fallbacks; do not load Google Fonts or other remote assets at runtime. | 4 | E9 font/network assertions; M typography review. |
| VIS-04 | Plain business English, short labels, no exclamation marks, consistent currency; Late/Done/Archived/errors/chart meaning conveyed in text as well as color. | 4, 5 | F labels; E9; M copy/state review. |
| VIS-05 | All inputs, sorts, dialogs, activity actions and pipeline controls have accessible names and keyboard use/visible focus; expose chart values as adjacent text or accessible table; laptop/desktop layouts retain reachable actions with horizontal table scrolling. | 4–6 | F accessibility; E9; M both viewports. |
| SEED-01 | Realistic organizations across industries, contacts in all statuses, deals in every stage with recent-month won/lost dates, late/future closes, recent activities and overdue/soon/later/completed follow-ups; include archived examples and valid links/values. | 2, 6 | B seed coverage; E1/E8; M first-use screens. |

## Testing and quality gates

Sources: [Testing strategy](../../spec.md#testing-strategy), [Product quality gates](../../spec.md#product-quality-gates), and [intent success criteria](intent.md#success-criteria).

| ID | Acceptance checks | Phases | Planned proof |
| --- | --- | --- | --- |
| QA-01 | `npm test` runs Vitest, pytest and Playwright with installed Chromium or Google Chrome; any suite failure fails the command; Playwright owns startup/shutdown without a pre-running app. | 1, 6 | M clean invocation and failure propagation; retained suite reports. |
| QA-02 | Backend/browser tests use disposable databases; frontend tests mock API; no test reads/resets/alters working data; control dates/time zone for repeatable overdue/month/close-date cases. | 1–6 | Test fixture/configuration review, isolated execution and negative path guard checks using disposable sentinel files. |
| QA-03 | Each required backend/frontend/browser testing-strategy behavior has a concrete case; complete full CRM and persistence walkthrough with no uncaught exceptions, unexpected local request failures, or console errors; all suites pass at delivery revision. | 2–6 | B/A/F reports; E1–E10; M eight intent criteria. |
| QA-04 | At 1280×800 and 1440×900, review every screen/action plus empty/error states, keyboard workflows and chart readability; text contrast ≥4.5:1 and large text/control boundaries ≥3:1; every action shows a result/error. | 4–6 | M recorded viewport/contrast/keyboard review; E9. |
| QA-05 | With ≥500 organizations, ≥500 contacts, ≥500 deals and ≥2,000 activities, tables/board/dashboard become usable within two seconds of navigation on a typical running development laptop; record machine/timings and investigate misses. | 6 | M disposable scale fixture, measurement definition and per-route timings. |
| QA-06 | Offline workflows make no external request after installation; startup/reset work on all three named OSes; tests preserve working data; full restart and schema upgrade retain links, edits, events and order. | 6 | E8/E9/E10; M platform matrix; QA-02 isolation evidence. |

## Intent acceptance crosswalk

Each criterion requires both its mapped checks and an observed salesperson walkthrough. These references are a coverage index, not a substitute for the detailed requirements above.

| Intent criterion | Requirement IDs | Browser/manual proof |
| --- | --- | --- |
| 1. One-command start and populated screens | ENV-01–ENV-04, NAV-01, SEED-01 | E1; documented startup on supported OSes. |
| 2. Record management, archive integrity, persistence/reset | NAV-02–NAV-06, ORG-01–ORG-02, CON-01, DEAL-01, DATA-02, ENV-04, API-02, MIG-01–MIG-05 | E2–E4/E8/E10; archive/restore and schema-upgrade preservation walkthrough. |
| 3. Contact statuses and required/fixed/matching relationships | CON-01–CON-03, DEAL-02–DEAL-03, DATA-03–DATA-04 | E2–E4; invalid API mutation checks. |
| 4. Pipeline movement/order/totals/creation/Late | PIPE-01–PIPE-05, STAGE-01–STAGE-03, MET-01–MET-02, MET-05 | E4/E6/E8; mouse and keyboard walkthrough. |
| 5. Activities, timelines and follow-up completion | ACT-01–ACT-03, CON-02, DEAL-02, STAGE-03, MET-06, DASH-03 | E5/E7; both subject types and activity restoration. |
| 6. Correct changing metrics and close dates | STAGE-02, MET-01–MET-06, DASH-01–DASH-03, DATA-05, DATA-07 | E4/E6/E7; known-data exact-value checks. |
| 7. Professional brand-led screens and charts | VIS-01–VIS-05, DASH-02 | M Flow/brand review at both sizes; E9 accessibility. |
| 8. Real-browser use of every screen/action with clean console | QA-03–QA-04, all workflow IDs above | E1–E10 plus documented manual walkthrough, not automated passes alone. |

## Source section audit

The following index maps source sections to the detailed requirement rows above; each row records phases and planned proof. Clauses within the rows still require individual case enumeration before implementation.

| Source | Requirement IDs |
| --- | --- |
| Intent: problem, proposed outcome, affected users, constraints, open questions | ENV-01–ENV-05, NAV-01–NAV-06, QA-03–QA-06 |
| Intent: five sections, records, sample data, look and feel | ORG-01–ORG-02, CON-01–CON-03, DEAL-01–DEAL-03, ACT-01–ACT-03, DATA-01–DATA-07, STAGE-01–STAGE-03, PIPE-01–PIPE-05, MET-01–MET-06, DASH-01–DASH-03, VIS-01–VIS-05, SEED-01 |
| Intent: success criteria | Eight-row intent acceptance crosswalk above |
| Spec: concerns, goal and scope | ENV-03, ENV-05, NAV-04–NAV-05, DATA-02, DATA-04, DATA-07, MET-03–MET-04, VIS-03 |
| Spec: navigation and dashboard, organizations, contacts, deals, pipeline | NAV-01–NAV-06, DASH-01–DASH-03, ORG-01–ORG-02, CON-01–CON-03, DEAL-01–DEAL-03, ACT-01–ACT-03, PIPE-01–PIPE-05, MET-01–MET-06 |
| Spec: record and archive rules, record fields, stage and close-date rules, metric definitions | DATA-01–DATA-07, ACT-01–ACT-03, STAGE-01–STAGE-03, PIPE-02, MET-01–MET-06 |
| Spec: data and API design, migrations | ENV-01–ENV-04, DATA-01–DATA-07, PIPE-02, MIG-01–MIG-05 |
| Spec: HTTP contract, each resource/method, query and status | API-01–API-07, DATA-03–DATA-04, ACT-01–ACT-03, STAGE-01–STAGE-03, PIPE-02, MET-01–MET-06 |
| Spec: visual design and accessibility, sample data | VIS-01–VIS-05, NAV-01–NAV-06, DASH-01–DASH-03, PIPE-01–PIPE-05, SEED-01 |
| Spec: testing strategy and functional, integrity, usability, scale, offline/isolation gates | QA-01–QA-06, MIG-01–MIG-05, DATA-01–DATA-07, STAGE-01–STAGE-03, MET-01–MET-06 |
| Stack: runtimes, storage, migration, commands, tests, README | ENV-01–ENV-04, DATA-05–DATA-06, MIG-01–MIG-05, QA-01–QA-02, QA-06 |

## Delivery entries and coverage report

### Phase 1 acceptance-case inventory

These cases are planned, not passing tests. Requirements extending beyond Phase 1 retain their later cases in the register above.

- `ENV-01.a`: root npm workspace contains a React/TypeScript/Vite frontend. `ENV-01.b`: Python 3.12, uv, FastAPI and SQLAlchemy Core are configured at the documented paths. `ENV-01.c`: frontend exchanges JSON with the local API; persistence remains for Phase 2.
- `ENV-02.a`: `npm run dev` starts and stops both processes. `ENV-02.b`: prerequisites and daily startup are documented separately. `ENV-02.c`: reset and all three operating systems remain to be verified in Phases 2 and 6. `ENV-02.d`: course README remains unchanged.
- `ENV-03.a`: both development listeners bind loopback. `ENV-03.b`: `/api` is proxied locally. `ENV-03.c`: offline operation requires the Phase 6 network check.
- `ENV-04.a`: explicit working and test database paths are distinct. `ENV-04.b`: a test run preserves a working-file sentinel. Persistence, initialization and upgrades remain for Phases 2 and 6.
- `QA-01.a`: `npm test` invokes Vitest, pytest and Playwright. `QA-01.b`: failure of each suite produces a nonzero exit. `QA-01.c`: Playwright starts and stops the application with no existing server and uses installed Chromium or Google Chrome. `QA-01.d`: browser smoke loads the local shell.
- `QA-02.a`: backend and browser fixtures use disposable directories and reject the working database path. `QA-02.b`: frontend tests mock API requests. `QA-02.c`: test time and timezone are controlled. `QA-02.d`: sentinel contents are unchanged after the suites.

### Phase 1 delivery in progress

`ENV-01`–`ENV-04`, `QA-01`, `QA-02`: in progress. Implementation: root `package.json`, `pyproject.toml`, `scripts/dev.mjs`, `scripts/test.mjs`, `backend/app.py`, `backend/config.py`, `frontend/vite.config.ts` and `playwright.config.ts`. Partial cases: `frontend/src/App.test.tsx` (`ENV-01 renders the application shell`), `backend/tests/test_smoke.py::test_env_01_api_returns_json`, `backend/tests/test_config.py` and `e2e/smoke.spec.ts` (`QA-01 starts the shell and proxies the local API`). [Evidence](../../evidence/2026-12-28-runtime-smoke.md) records commands, environment, dirty source and limitations. Remaining cases include real persistence isolation, controlled clock, suite failure propagation, full process lifecycle and platform checks. None of these grouped requirements is verified.

Additional Phase 1 cases: `scripts/test-runner.test.mjs` checks simulated failure propagation for each suite; `backend/tests/test_clock.py` checks a fixed clock and rejects it outside test mode. See [schema evidence](../../evidence/2026-12-28-initial-schema.md). Broader timezone, actual subprocess failure and isolation checks remain open.

### Phase 2 initial schema in progress

`MIG-01`, `DATA-01`, `DATA-06`: in progress. Case inventory: `MIG-01.a` empty-to-head migration; `.b` metadata comparison; `.c` named checks and indexes; `.d` single head; `.e` populated historical upgrade with test-only successor until a real successor exists; `.f` reviewed append-only migration and SQLite batch/backfill handling. `DATA-01.a` four record IDs/timestamps/archive fields; `.b` event IDs/timestamp and immutable service/API; `DATA-06.a` enforced foreign keys including matching contact/organization; `.b` value, stage, date, subject and probability checks; `.c` indexes; `.d` failed service mutations roll back. Only the initial schema and some constraint cases have been exercised. Implementation: `backend/schema.py`, `backend/db.py`, `backend/migrations/env.py`, `backend/migrations/versions/71e8e32999d3_initial_schema.py`. Cases: `backend/tests/test_migrations.py::test_mig_01_schema_matches_metadata_and_has_indexes`, `backend/tests/test_migrations.py::test_data_06_constraints_and_relationships`. [Evidence](../../evidence/2026-12-28-initial-schema.md) lists partial results and limitations. Migration lifecycle, historical upgrade and service behavior remain open.

`MIG-04`: in progress. Cases: `.a` competing process excludes migration; `.b` validated snapshot includes WAL; `.c` manifest records source, target, code and location; `.d` backup failure blocks upgrade; `.e` failed or interrupted migration leaves durable failure and backup artifacts; `.f` startup refuses uncertain state without blind retries. `backend/backup.py` provides the snapshot/manifest component; `backend/tests/test_backup.py` covers a WAL snapshot and preservation of existing artifacts. The helper does not acquire maintenance access or establish safe upgrade sequencing. See [evidence](../../evidence/2026-12-28-initial-schema.md); all other cases remain open.

### API, service and interface increments

`MIG-02`–`MIG-04`, `SEED-01`, `DATA-02`–`DATA-05`, `DATA-07`, `STAGE-01`–`STAGE-03`, `PIPE-02`, `MET-01`–`MET-03`, `MET-06`, `ACT-02`–`ACT-03`, `API-01`–`API-07`: in progress. Implementation includes `backend/migrate.py`, `backend/seed.py`, `backend/services/records.py`, `backend/schemas.py`, `backend/routes/records.py`, and `backend/routes/insights.py`. Exact partial checks include `backend/tests/test_migration_runner.py`, `test_seed.py`, `test_transitions.py`, `test_archive.py`, `test_ordering.py`, `test_dates.py`, `test_validation.py`, `test_api_contract.py`, `test_lists.py`, `test_timelines.py` and `test_pipeline_dashboard.py`; individual test names carry requirement IDs. The `test_api_02_every_collection_and_detail_route_has_saved_json` and `test_api_05_collection_rejects_invalid_query_for_every_resource` cases now cover all four resource kinds and invalid query parameters. Evidence and remaining limits are recorded in [workflow evidence](../../evidence/2026-12-28-workflow-increment.md) and [current acceptance evidence](../../evidence/2026-12-29-acceptance.md). The required full field, archive, recovery and manual browser matrices are not yet complete.

`API-05` also has `backend/tests/test_lists.py::test_api_05_default_and_max_page_sizes_count_before_pagination` for the 25/100/101-record boundary; it passed in the focused lists suite and is included in the current full run.

`NAV-01`–`NAV-06`, `ORG-01`–`ORG-02`, `CON-01`–`CON-03`, `DEAL-01`–`DEAL-03`, `ACT-01`–`ACT-03`, `PIPE-01`–`PIPE-05`, `DASH-01`–`DASH-03`, `VIS-01`–`VIS-05`: in progress. Implementation includes `frontend/src/App.tsx`, `frontend/src/features/Records.tsx`, `frontend/src/features/Pipeline.tsx`, `frontend/src/styles.css` and locally bundled fonts. Partial automated cases are in `frontend/src/App.test.tsx`, `frontend/src/features/Records.test.tsx`, `frontend/src/features/Pipeline.test.tsx` and `e2e/smoke.spec.ts`. [Workflow evidence](../../evidence/2026-12-28-workflow-increment.md) includes limited visual checks and a scale probe. The full component/browser matrices, accessibility/contrast review and end-to-end salesperson walkthrough remain open.

The expanded `e2e/smoke.spec.ts` `DASH-01 dashboard and board agree after won and archive changes` case checks every displayed monthly chart value and stage funnel amount, plus Won archive/restore and transition to Lost in both dashboard and board. It passed at 1280×800 in `npm test` and in a focused 1440×900 run; see [current acceptance evidence](../../evidence/2026-12-29-acceptance.md). This adds a concrete case without verifying the broader grouped rows.

Unlisted groups remain planned; verified requirements: **0**. No phase has passed its implementation exit gate. Before marking any entry verified, attach all implementation and evidence fields defined above. Report state counts and uncovered acceptance cases in `STATUS.md` at each phase exit.

Final coverage requires a fresh source-to-register audit and current proof for every in-scope acceptance case. Missing cases, missing links, stale runs, skipped platforms, failures, and blocked requirements remain visible and prevent claiming full delivery.
