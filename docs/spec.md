# Accountable product specification

## Problem and product

Small businesses often track customers and sales across spreadsheets, inboxes, and people's heads. This makes it hard to see which companies they work with, who their contacts are, what's in the sales pipeline, what happened most recently with a customer, and what needs doing next.

Accountable is a local business management system, currently a single-user sales CRM for one salesperson on a team. It brings follow-ups, contacts and interactions, pipeline, and revenue forecasting into one place. The product has five sections: Dashboard, Organizations, Contacts, Deals, and Pipeline. It supports hundreds of records and works offline after installation.

The product supports light and dark modes, with light mode as the default and a remembered choice in each browser. It has no sign-in or multi-user sharing, phone layout, automatic device-theme matching, external integrations, import/export, custom pipeline stages or fields, AI features, or non-USD currency. This document describes the product as it stands today.

## Navigation and page behavior

- Use persistent desktop navigation for the five sections. Each section has a clear title, primary action, loading state, empty state, and actionable error state.
- Provide a light/dark mode toggle in the persistent navigation bar on every page across all five sections, including detail pages and archived views. The toggle is keyboard usable, has a visible focus indicator and an accessible name, and exposes its current state. Switching modes updates the current page immediately without a reload or loss of entered form values.
- The Dashboard is the landing route. Organization, contact, and deal names in lists and cards open their detail pages. Linked records on detail pages are clickable, including archived records.
- Organizations, Contacts, and Deals each have an active table and an archived view. Each table supports text search, click-to-sort column headings with a visible direction, add, edit, and archive on each row. Search and sort operate over the full matching dataset, not just the visible page. Use pagination or equivalent bounded rendering so hundreds of records stay usable.
- The archive action opens a confirmation dialog that names the record, explains the relevant effects below, and offers Cancel and Archive. For an organization, explain that existing active contacts/deals stay active and their unfinished follow-ups are unaffected. For a contact or deal, explain that existing active linked records stay active and its unfinished active follow-ups remain on the dashboard; a deal leaves the active pipeline, while a won deal still counts in historical won figures. For an activity, explain that it leaves recent activity and follow-up tasks while its history remains available for restoration. Archived rows offer Restore. Archived records' own fields are read-only until restored, but remain readable from links and archived views; existing activity controls remain available on archived contact/deal pages according to the activity's own archive state.
- Forms show required fields, inline validation, and a clear error message if a save fails. Keep entered values after validation or network errors. Cancel leaves data unchanged.
- Links to archived records show an “Archived” badge. Selectors used to create links list only active records. Existing archived links may remain when unrelated fields are edited; changing a deal's main contact requires a valid active replacement at its existing organization.
- Mouse drag and drop is the main pipeline interaction. Provide a visible keyboard or menu action to move a deal to a stage and to change its order, so the same work is possible without dragging.

### Dashboard

Show these sections together, with figures that update after mutations without requiring a browser refresh:

- Summary cards for open pipeline value, expected revenue, open deal count, and overdue follow-up count.
- A line chart of deals won per month and a bar chart of USD won revenue per month, both for the current month and previous five calendar months. Empty months show zero.
- A funnel-style chart of **current open deal value by stage** in the order New, Qualified, Proposal, Negotiation. Give exact values in text or accessible tooltips. The chart is a current-state view, not a historical conversion rate.
- Recent activity, newest first, combining user-entered activities and automatic deal-stage events. Show its subject and timestamp; omit archived activities.
- Follow-ups split into Overdue (before today) and Upcoming (today through the next seven days), ordered by date. A Done action removes the task immediately. Completed and archived activities never appear. An active unfinished activity remains eligible when its contact or deal is archived; label the subject Archived and keep Done usable. A link opens the owning contact or deal.

### Organizations

- Active table: name, industry, website, counts of active contacts and active deals, plus actions. Search name, industry, website, and notes; sort the displayed columns.
- Detail: organization fields, notes, linked contacts, and linked deals. Show archived linked records with badges, not silently omit them. Provide edit and archive actions.

### Contacts

- Active table: name, organization, email, phone, status, plus actions. Search name, organization, email, phone, and job title; filter by Lead, Qualified, or Customer; sort displayed columns. Archived view supports the same search and status filter.
- Detail: contact fields, organization link, related deals where this contact is the main contact, and a newest-first timeline. The timeline contains activities linked directly to this contact and stage events recorded while this contact was the deal's main contact, with the deal named on each event.
- The detail page can log a note, call, or email with a description, occurrence date/time, and optional follow-up date. It can edit or archive its user-entered activities and mark a follow-up Done. An archived-activity view on the timeline allows restoration.

### Deals

- Active table: name, organization, main contact, stage, USD value, probability, expected close date, actual close date, plus actions. Search name, organization, and main contact; sort displayed columns. An open deal with an expected close date before today is visibly marked Late. Archived view supports search and sorting too.
- Detail: all deal fields, links to organization and main contact, and a newest-first timeline of activities linked to this deal plus automatic stage events. Provide activity logging, editing, archiving, restoration, and Done as on a contact.
- The edit form shows the organization as read-only, allows a different main contact from that organization, and allows a manual probability. Choosing a different stage applies that stage's default probability. Editing other fields, including probability, without changing stage keeps the current probability.

### Pipeline

- Six columns in this order: New, Qualified, Proposal, Negotiation, Won, Lost. Active deals appear as cards in their current stage. Each card shows name, organization, USD value, expected close date, probability, and a Late marker when applicable.
- A card can be dropped at any position in any column, including its own. The resulting stage and order persist after refresh and restart. Moving stages applies the new stage's default probability and records a stage event. Reordering within one column does not change probability or create a stage event.
- Each open-stage column shows its active deal count, total value, and expected revenue. Won and Lost columns show their active deal count and total closed value, labeled Won value or Lost value; they do not contribute to open totals. The board header shows open pipeline value and expected revenue.
- Each column has an Add deal action that starts a new deal at that stage. The deal still requires an active organization and a matching active main contact.

## Records and rules

Organizations, contacts, deals, and activities have a stable ID, creation and update timestamps, and an optional archived timestamp. Archive and restore change that timestamp; neither operation deletes a row or cascades to related rows. An archived record is excluded from active lists. Restoring it returns it to the active list with its links intact. Editing archived records requires restoring them first. Stage events have stable IDs and timestamps but cannot be edited or archived.

### Archive and restore rules

- Archive state belongs to each record independently. Archiving an organization does not archive its contacts or deals; archiving a contact or deal does not archive its activities or complete their follow-ups. Active linked records remain editable according to their own state, with archived links labeled clearly.
- On an archived contact/deal page, its own fields remain read-only, but active existing activities may be edited, marked Done, or archived. Archived existing activities may be restored even while their subject remains archived; they must be restored before editing or changing Done. Restoring an unfinished activity can make its follow-up reappear according to its date. Keep these controls available on archived parent pages and allow Done from the dashboard. A new activity or changed subject still requires an active contact/deal; retaining or restoring an existing link is not creating a new one.
- Archive/restore preserves contact status, activity Done state, deal stage, probability, value, expected and actual close dates, and all links. Restore does not require restoring linked organizations, contacts, or activity subjects. It never applies stage defaults, resets a close date, or creates a stage event.
- Restoring a deal appends it after the currently active cards in its existing stage, including Won or Lost. Preserve the relative order of other cards, apply restoration and position updates transactionally, and persist that order across refresh/restart.
- Active deal tables and all pipeline columns/totals use active deals only; archived deals remain available in the archived view. Historical monthly won count/revenue includes both active and archived deals currently in Won, grouped by actual close month. Archiving/restoring a won deal leaves those historical figures unchanged; reopening it or changing it to Lost after restoration removes its contribution. These figures reflect the current Won stage and actual close month, so later stage changes can revise them.

### Record fields

| Record       | Fields and validation                                                                                                                                                                                  | Relationships                                                                                       |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------- |
| Organization | Required name; optional website, industry, notes. Trim text input.                                                                                                                                     | Has many contacts and deals.                                                                        |
| Contact      | Required name, organization, and status (`Lead`, `Qualified`, `Customer`); optional email, phone, job title. Validate email format when present.                                                       | Belongs to exactly one organization, fixed after creation. May be the main contact of many deals.   |
| Deal         | Required name, organization, main contact, stage, USD value, probability, and expected close date. Value is nonnegative; probability is an integer from 0 to 100. Actual close date is system managed. | Organization is fixed after creation. Main contact may change but must belong to that organization. |
| Activity     | Required type (`Note`, `Call`, `Email`), subject (one contact or one deal), description, and occurrence timestamp; optional follow-up date; Done flag defaults false.                                  | Belongs to exactly one contact **or** one deal.                                                     |
| Stage event  | Deal, previous stage, new stage, main-contact ID at the time of the change, occurrence timestamp. Created automatically and immutable.                                                                 | Belongs to one deal; displayed in deal, relevant contact, and recent-activity timelines.            |

Use integer cents for stored USD values and decimal-safe arithmetic for calculations. Display money with `USD` or `$` and two decimal places consistently; chart axes may abbreviate amounts if full values remain available. Never use floating-point storage for money.

### Stage and close-date rules

| Stage       | Default probability | Open? |
| ----------- | ------------------: | ----- |
| New         |                 10% | Yes   |
| Qualified   |                 25% | Yes   |
| Proposal    |                 50% | Yes   |
| Negotiation |                 75% | Yes   |
| Won         |                100% | No    |
| Lost        |                  0% | No    |

- New deals receive the selected stage's default probability unless the user explicitly enters another valid probability. A stage change resets any prior manual override to the destination stage's default.
- Entering Won or Lost sets actual close date to today's local date. Moving between Won and Lost resets it to the day of that move. Reopening a closed deal clears actual close date. A change that leaves the stage unchanged leaves actual close date unchanged. Closed deals must have an actual close date; open deals must not.
- Each real stage change produces one stage event with its old and new stages, including moves into or out of Won/Lost. Creating or reordering a deal does not produce one.
- A contact's organization and a deal's organization cannot change after creation, even when no deals are linked or the record is restored from archive. Show these fields as read-only on edit forms and reject attempted API changes with a field-specific error. A deal's main contact can change only to an active contact at its fixed organization. A person at a new organization is represented by a new contact record; duplicate names or email addresses across contact records are allowed.

### Metric definitions

- **Open deal:** active deal in New, Qualified, Proposal, or Negotiation. Won, Lost, and archived deals are excluded from all open-pipeline metrics.
- **Open pipeline value:** sum of the USD values of open deals.
- **Expected revenue:** for each open deal, round `value × probability / 100` to the nearest cent, then sum the rounded amounts. Use the same calculation on the dashboard, board, and stage columns.
- **Won deals and won revenue:** all deals currently in Won, including archived deals, counted and summed by actual close month. Archiving/restoring does not change their contribution. A reopened or lost deal no longer contributes. The six-month chart includes a deal only when its actual close date falls in that window. These historical figures intentionally differ from the pipeline's active-only Won column count/value.
- **Current-stage funnel:** sum of active open deal values separately for each open stage; it uses each deal's current stage and does not count a deal more than once.
- **Late deal:** active open deal whose expected close date is before today. Today is not late.
- **Follow-up task:** active activity with a follow-up date and Done=false, regardless of whether its contact/deal or that record's organization is archived. Overdue is before today; Upcoming is today through seven days from today, inclusive. Activities with later dates appear when they enter that window. An activity can be Done even if its follow-up date is later. Only the activity's own archive/Done/date state determines task eligibility.

## Data and API design

- Use the stack in `docs/TECH_STACK.md`: React, TypeScript, Vite in `frontend/`; FastAPI, Python 3.12, SQLAlchemy Core, and SQLite in `backend/`; JSON over a local HTTP API. Keep the database in a local file. Seed realistic sample data only when the database is new.
- Bind the development backend to loopback by default. The frontend talks only to that local backend; do not make the no-auth API reachable from the local network by default.
- Use database foreign keys, check constraints, and indexes for common filters and sorts. Enforce cross-record rules and stage transitions in backend transactions. The API, not the UI, is the source of truth for validation and metrics.
- Keep ordering explicit per stage in persistent storage. Perform a card move and the position updates it affects in one transaction. The frontend updates its board promptly and reconciles with the API response; on failure it restores the prior state and shows an error.
- `npm run dev` starts frontend and backend together; `npm run seed` explicitly replaces the working database with the sample data. Document both in `docs/STATUS.md`. Do not modify the course `README.md`.

### Schema migrations and data upgrades

- Use Alembic with SQLAlchemy Core metadata to manage a versioned migration history, including the initial schema. Persist the applied revision in SQLite. Create and upgrade application and test schemas through migrations; creating current tables directly is not an upgrade strategy.
- `npm run dev` checks and applies supported pending migrations before accepting API requests. A fresh database receives the initial schema and then sample data once; an existing database upgrades without reseeding or losing records, IDs, links, timestamps, archive states, activity history, or pipeline positions. An already-current database requires no migration. Initialization must be recoverable if interrupted between schema creation and first seeding, without confusing a populated database with a new one.
- Add a new revision for each schema change after its predecessor has been used. Review generated migration candidates, including any required data backfill, constraints, indexes, and SQLite table recreation. Keep applied migration history immutable. Use Alembic/SQLAlchemy operations, consistent with the no-handwritten-SQL stack constraint.
- Acquire exclusive maintenance access before changing an existing schema and take a consistent local backup outside Git. Record the source and target schema revisions and backup location. A backup failure or a database in use blocks the upgrade; do not proceed without protection.
- If a migration fails or is interrupted, do not serve requests against the uncertain schema, reseed, automatically downgrade, or blindly mark the target revision as applied. Retain the backup and failure details. Refuse unknown/newer revisions and unversioned databases containing application data with an actionable error rather than treating them as fresh installations.
- Document recovery with the app stopped: preserve the failed database for diagnosis, restore the validated pre-upgrade backup with its matching application revision, and verify its data before resuming. A code checkout alone does not restore a database schema. Routine recovery uses backup restoration, not an assumed lossless downgrade; any supported downgrade requires explicit tests of its data semantics.
- `npm run seed` remains the explicit destructive sample-data reset. It uses the migration-managed current schema, and seed failure must not leave a partially replaced dataset. Migration and seed tests use disposable databases only.

### HTTP API contract

Expose JSON under `/api`. Keep record IDs opaque and stable; clients must not infer order or type from an ID. Dates use `YYYY-MM-DD`, timestamps use UTC ISO 8601, money fields use integer cents (for example `value_cents`), and probability fields use integer percentages. Stage, contact status, activity type, and activity subject type use lowercase enum values in JSON; the UI renders readable labels. Server-generated fields such as IDs, timestamps, stage events, and actual close date are returned by the API and cannot be set by clients. The API returns the saved resource after a successful mutation, so the UI can reconcile its state.

| Resource      | Endpoints                                                                                                                                            | Required behavior                                                                                                                                                                                                                                                                                                                                                                               |
| ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Organizations | `GET, POST /api/organizations`; `GET, PATCH /api/organizations/{id}`; `POST /api/organizations/{id}/archive`; `POST /api/organizations/{id}/restore` | List, read, create, edit, archive, restore. Detail reads work for archived records.                                                                                                                                                                                                                                                                                                             |
| Contacts      | Same collection, detail, archive, and restore pattern under `/api/contacts`                                                                          | Create requires an active organization. Updates cannot change `organization_id`.                                                                                                                                                                                                                                                                                                                |
| Deals         | Same collection, detail, archive, and restore pattern under `/api/deals`                                                                             | Create requires an active organization and active main contact at that organization. Updates cannot change `organization_id`; a replacement main contact must be active and at that organization. Stage changes apply the close-date and probability rules. Restore preserves business state and existing archived links, appends to the same stage's active order, and creates no stage event. |
| Activities    | Same collection, detail, archive, and restore pattern under `/api/activities`                                                                        | Create requires exactly one active contact or deal subject. `PATCH` handles field edits and setting `done` to true or false for active activities, even when their existing subject is archived. Activity archive/restore also works with an archived subject; archived activities must be restored before editing. Changing a subject requires an active replacement.                          |
| Pipeline      | `GET /api/pipeline`; `POST /api/deals/{id}/move`                                                                                                     | Read ordered active cards and totals. Move body contains `stage` and zero-based `position`; clamp a position beyond the last card to the end. Return the moved deal and affected column order/totals. A move to the same stage at a different position only reorders.                                                                                                                           |
| Timelines     | `GET /api/contacts/{id}/timeline`; `GET /api/deals/{id}/timeline`                                                                                    | Return activities and stage events in one newest-first sequence, with type and subject information. Accept an archived-activities filter for restoration views.                                                                                                                                                                                                                                 |
| Dashboard     | `GET /api/dashboard`                                                                                                                                 | Return summary figures, six monthly count/revenue buckets, current-stage funnel buckets, recent activity, and overdue/upcoming tasks using the metric definitions above.                                                                                                                                                                                                                        |

List endpoints accept `q`, `sort`, `direction=asc|desc`, `page` (starting at 1), `page_size` (default 25, maximum 100), and `archive=active|archived` (default active). Contacts additionally accept `status` and `organization_id`; deals accept `stage`, `organization_id`, and `main_contact_id`; activities accept `subject_type` and `subject_id`. The server allowlists sortable fields. A list response contains `items`, `total`, `page`, and `page_size`; `total` is the count after filters and before pagination. Use a stable ID tie-breaker for equal sort values. Detail and timeline endpoints remain readable when their parent record is archived.

Return `201` for create, `200` for reads and successful updates/actions, `404` for an unknown ID, `422` for invalid fields or query values, and `409` when current record state prevents an action (for example, linking to a newly archived record). Errors have a stable `code`, human-readable `message`, and `fields` map when a specific input is at fault. Reject attempts to change a fixed organization or to send a mismatched main contact. Never partially apply a failed mutation. Stage events are read-only and have no write endpoint.

## Visual design and accessibility

**Flow is the selected design.** Preserve its typography, spacing and layout across all five sections in both modes. Light mode retains its Midnight navigation bar and Sea Green active tab; dark mode uses the theme colors below with a clearly distinguished active tab.

- Follow the [Flow dashboard](mockups/flow-dashboard.html) for the four summary cards, horizontal funnel showing current open value by stage, and monthly charts. Keep follow-ups and recent activity in the right column.
- Follow the [Flow pipeline](mockups/flow-pipeline.html) for the summary and stage breakdown above the six columns. Show each deal’s probability as both a bar and a percentage.

The mockups define the visual layout. The page behavior, accessibility and data rules in this specification apply to the working app.

- Light desktop layout: page background `#F0F4F5`, rounded white panels and cards without one-edge borders. Use Midnight `#073B4C` for primary text. Keep gradients restrained.
- Dark desktop layout: page background `#04232E`, black panels and cards, and Sea Mist `#CDD8DB` for primary text, following the brand palette. Keep panels rounded without outlines or one-edge borders. Choose navigation, secondary surfaces and muted text for clear visual hierarchy and contrast; Midnight is not required where it conflicts with dark mode readability.
- Bundle Instrument Sans for headings and body, Instrument Serif sparingly for a tagline or quote, and JetBrains Mono for numbers, code, and identifiers. Provide system fallbacks. Fonts must not depend on runtime access to Google Fonts.
- Use Sea Green `#06D6A0` as primary, Marigold `#FFC145` as secondary, Coral `#F78C6B` as tertiary, Cerulean `#118AB2` for information, and Raspberry `#EF476F` for alerts. The brand pairings are Midnight text on Sea Green, Marigold, and Coral, and white text on Cerulean and Raspberry. Use Sea Green, Marigold, Coral, then Cerulean and Raspberry when series need distinct colors. Darken bright brand colors when used as small text on light surfaces; use lighter variants where needed on dark surfaces. Dark-mode foreground/background pairings must meet the contrast thresholds below, adjusting token values when a base brand pairing falls short.
- Use plain business English, short labels, and no exclamation marks. Always show currency on money values. Communicate Late, Done, Archived, errors, and chart meaning with text as well as color.
- Inputs, table sorting, dialogs, activity actions, and pipeline moves must be keyboard usable with visible focus. Give controls accessible names; expose chart values in adjacent text or an accessible table. Do not rely on color alone for stage or status.
- Design for laptop and desktop widths, including horizontal scrolling where a wide data table needs it. Phone layout is outside the MVP.

### Theme behavior and tokens

- Light mode is the default when no choice has been saved. Remember either selected mode in the same browser across page navigation, reloads and browser restarts. Sharing the choice across browsers is not required. Do not follow the device's light/dark setting.
- Preserve the existing light-mode appearance apart from the navigation toggle and color adjustments needed for accessibility. Switching modes changes colors while retaining layout, typography, content and functionality.
- Keep all UI color values in one centralized set of theme tokens, with light and dark values. Components, charts and interaction states consume these tokens; do not scatter literal colors or component-specific theme overrides throughout the app.
- Apply the selected mode throughout navigation, lists, detail and archived views, forms, dialogs, tooltips, charts, pipeline cards and drag previews, badges, and loading, empty, validation, success and error messages. Chart labels, axes, series and tooltips remain readable in both modes; retain text or accessible values alongside color cues.
- Both modes meet the same accessibility requirements: normal text has at least 4.5:1 contrast; large text and control boundaries have at least 3:1. Focus remains visible, and status and chart meaning never depend on color alone.
- Add no dependencies for theming unless the change plan documents why one is needed.

## Sample data

- Seed organizations from several industries; contacts across all three statuses; deals in all six stages, with won and lost dates across recent months, future expected closes, and late open deals; and activities with recent history plus overdue, due-soon, later, and completed follow-ups. Include a few archived records so restore flows are visible. Use believable USD values and organization/contact links.

## Testing strategy

`npm test` runs the frontend Vitest suite, backend pytest suite, and Playwright end-to-end suite with installed Chromium or Google Chrome. Playwright starts and stops the app itself. Backend and browser tests use dedicated disposable SQLite databases; frontend unit tests mock the API. Tests must never read, reset, or alter the user's working database. Use controlled dates and a fixed local time zone in tests so overdue, monthly, and close-date expectations do not change with the clock.

| Layer                    | What it proves                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| ------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Backend tests            | API validation and status codes; required and immutable organization links; archived-link rejection; archive/restore without cascading; stage probability and actual-close-date transitions; one event per stage change; move ordering; exact cent-based metrics; follow-up date windows; seed/reset behavior on a disposable database; migrations from empty and populated supported prior revisions, compatibility rejection, failure recovery, and backup restoration without data loss.   |
| Frontend tests           | Form validation and retained input on error; status filters, search/sort controls, archive confirmation, Done action, late and archived labels, chart value labels, and keyboard-accessible pipeline controls. Mock the API where these are component behaviors.                                                                                                                                                                                                                              |
| Browser end-to-end tests | Start with sample data, visit all five sections, create/edit/archive/restore each record kind, log and complete a follow-up, change and reorder a deal, confirm dashboard changes, then refresh and restart to verify persistence. Include a rejected mismatched contact and a rejected attempt to change a fixed organization. Start against a supported older schema and verify migration preserves user changes; failed migration prevents API readiness and reports recovery information. |
| Manual browser review    | At desktop sizes, inspect each screen and primary action as a salesperson would, including empty and error states, keyboard navigation, chart readability, and the browser console. Run with external network access disabled to verify local fonts and offline use.                                                                                                                                                                                                                          |

Theme coverage includes an end-to-end test that starts with no saved preference, verifies light mode by default, switches to dark mode through the navigation toggle, and verifies the choice after navigation and reload. Verify switching back to light mode and remembering that choice too. Confirm persistence across browser restarts during browser review. Review all five sections, detail and archived views, dialogs, charts and messages in both modes, including keyboard operation and contrast. Save dashboard and pipeline screenshots in both modes in `docs/changes/dark-mode/`; compare light mode with its pre-change appearance to confirm that only the toggle changes.

## Product quality gates

- **Functional:** `npm run check` passes locally, including all `npm test` suites and the theme toggle/persistence end-to-end test. GitHub Actions runs `npm run check:quick`, which omits browser end-to-end tests. Every user-facing behavior in this specification is demonstrated in the real-browser walkthrough. No uncaught exception, unexpected failed local API call, or browser-console error remains in the walkthrough.
- **Data integrity:** No successful API operation leaves a deal with a mismatched main contact, changes a contact's or deal's organization, loses a linked record during archive/restore, or creates duplicate stage events for one change. Dashboard and board sums match API values to the cent. Changes survive refresh, app restart, and supported schema upgrades; only the explicit seed command resets the working data. Migration failure recovery is demonstrated with a validated backup and matching application revision on disposable data.
- **Usability:** In both light and dark modes at 1280×800 and 1440×900 desktop viewports, all primary actions remain reachable; wide tables may scroll horizontally. Every action has a visible result or error. Search, sort, filters, archive, restore, follow-up completion, stage moves and the theme toggle work with a keyboard. Do not rely on color alone for state. Normal text has at least 4.5:1 contrast, and large text and control boundaries at least 3:1. Dashboard and pipeline screenshots in both modes are saved in `docs/changes/dark-mode/`.
- **Scale:** With a disposable dataset of at least 500 organizations, 500 contacts, 500 deals, and 2,000 activities, active tables, pipeline, and dashboard become usable within two seconds of navigation on a typical development laptop once the server is running. Record the machine and observed timings when checking this gate; investigate any route that misses it.
- **Offline and isolation:** Once dependencies and fonts are installed, normal app use makes no external network request. `npm test` leaves the working database untouched. `npm run dev` and `npm run seed` work on Mac, Linux, and Windows as specified in `docs/TECH_STACK.md`.
