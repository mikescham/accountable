# Dark mode evidence

## Visual comparison

Screenshots use disposable seeded data, a fixed June 12, 2026 UTC time, locally loaded fonts, and 1280×800 or 1440×900 Chromium viewports. The files in this folder cover the pre-change baseline and the final dashboard and pipeline in both modes. All screenshots are full page captures.

At 1280px, the light dashboard and pipeline match their baselines outside the new navigation toggle at the pixel level. The 1440px pipeline matches outside the toggle; the dashboard chart area has a small render timing difference from the baseline capture. Layout, typography, panel positions and palette were visually reviewed at both widths.

## Behavior and accessibility

- Vitest covers absent, invalid and valid preferences, storage exceptions, pre-mount initialization, consecutive toggles, dashboard content, and form values and validation feedback surviving a theme change.
- Playwright covers light default under a dark device setting, both saved choices across routes and reloads, keyboard activation and focus, retained search state, details and archived views, dialog errors, chart tooltip, empty list, Late and Archived badges, and drag preview.
- Axe audits all five sections, organization/contact/deal detail coverage, archived lists, record and activity dialogs, in both modes at both desktop sizes. Existing end-to-end tests continue to cover record workflows and pipeline moves.
- A disposable persistent Chromium profile was closed and relaunched against the same origin after selecting dark, then again after selecting light. Both selections survived the actual browser restart. The profile was removed afterward.
- The frontend sources have no remote font or theme dependency; fonts are served locally.

## Contrast measurements

Ratios below use the final CSS token values and WCAG relative luminance. Dark primary text on the page is **11.24:1** and on black panels **14.44:1**. Dark muted text on panels is **12.47:1**, links **12.96:1**, error text on its alert surface **7.73:1**, chart labels **14.44:1**, and navigation text **14.44:1**. Dark primary button text on Sea Green is **8.66:1**. The control border on black is above 3:1. Automated axe checks passed for the rendered views and dialogs.

The pre-existing light Recharts value labels use `#808080` on white, **3.95:1**, below the 4.5:1 normal-text target. This is unresolved because changing those labels would change the existing light appearance, which the intent explicitly requires preserving. Other measured light pairs include primary text on page **10.91:1**, muted text on panels **6.26:1**, links on panels **5.17:1**, and chart ticks on panels **5.74:1**. Axe reported no violations in its covered light views, but it does not establish the SVG value-label contrast.

## Commands

Focused frontend unit tests and the new theme and accessibility Playwright tests passed during implementation. `npm run check` was run after the screenshot server was stopped; its final result is recorded below.

**Full check:** passed. Frontend: 37 unit tests, 80.96% line coverage. Backend: 187 tests, 97.24% coverage. Browser: 34 tests passed, including the theme, accessibility and existing local-resource checks. Formatting, lint, complexity, type and secret checks passed; ESLint retained its existing nonblocking TanStack Table compiler warning.

On December 31, 2026, `npm run check` passed again with the same test counts and coverage. The restricted sandbox stalled the FastAPI test client before its first assertion; the full run completed with broader process permissions. Afterward, Playwright recaptured the eight final dashboard and pipeline images at 1280×800 and 1440×900 using a disposable seeded database, fixed June 12, 2026 UTC time, and loaded local fonts. The pipeline image files were byte-identical to their previous versions; the four dashboard images were refreshed.
