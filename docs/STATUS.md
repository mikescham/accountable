The MVP intent has been clarified with the user in `docs/intent.md`: one salesperson on a team, hundreds of records, equal priority for follow-ups, contacts and pipeline, required matching links, archiving instead of hard deletion, and actual close dates set by stage changes.

The MVP requirements and design are documented in `docs/spec.md`, with concerns and decisions at the top, an HTTP API contract, a testing strategy, and measurable MVP quality gates. Contact and deal organizations are fixed after creation; a person at a different organization gets a new contact record. Implementation has not yet started.

**Flow is the selected MVP design.** Use the following references for implementation. Summit and Press remain in `docs/mockups/` for comparison.

| Screen | Flow mockup | Playwright screenshot |
| --- | --- | --- |
| Dashboard | [HTML](mockups/flow-dashboard.html) | [PNG](mockups/flow-dashboard.png) |
| Pipeline | [HTML](mockups/flow-pipeline.html) | [PNG](mockups/flow-pipeline.png) |

The mockups use the same sample data as of June 12, 2026. The pages work offline with the styles, illustration and fonts in `docs/mockups/`. Navigation between the two screens and the expandable Won list work. CRM actions are static. Playwright checked both screens at 1280×800 and 1440×900 and captured the full pages at 1440 pixels wide.
