# Intent: dark mode

## Problem

Accountable only has a light mode, and some people prefer a dark screen.

## Proposed outcome

A dark mode with a toggle in the persistent navigation bar on every page, across every section.

## Constraints

- Light mode stays the default, and the app remembers the choice in the same browser across reloads and browser restarts. Sharing the choice across browsers is not required.
- Light mode looks exactly as it does today, apart from the toggle.
- Choose the dark palette using design judgment, prioritizing readability and contrast. Midnight is not required in dark mode; use a different color wherever it conflicts with the dark palette.
- Colors stay in one place, as tokens, with no scattered overrides.
- Text in dark mode meets the same contrast rules as spec.md.
- Charts, dialogs and messages follow the mode too.
- No new dependencies unless the plan makes the case for one.

## Not in this change

- Following the device's own dark mode setting.
- A layout for phones.

## Success criteria

1. npm run check passes.
2. A new end-to-end test proves that the toggle works and is remembered after a reload.
3. Screenshots of the dashboard and the pipeline in both modes are saved in docs/changes/dark-mode/.
