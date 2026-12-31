# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

- `docs/spec.md`: the first document to read; it describes the product as it stands today
- `docs/STANDARDS.md`: standards to follow when making changes
- `docs/changes/<branch name>/intent.md` and `plan.md`: intent and plan for a change
- Read only the folder for the current change under `docs/changes/`; don't read other change folders
- `docs/TECH_STACK.md`: the stack
- `docs/STATUS.md`: what's done so far

Update `docs/STATUS.md` when you finish a piece of work

Run `npm test` from the repository root to run the runner, frontend unit, Python, and end-to-end browser tests. The command exits nonzero if any suite fails.

Run `npm run check` from the repository root for formatting, lint, complexity, type, secret, coverage, and full test checks. Use `npm run check:quick` to omit end-to-end browser tests.

`npm install` installs the Lefthook pre-commit hook. Codex project hooks check `npm run check:quick` at turn end and block `.env` edits; review and trust them in `/hooks` when prompted.

At Deploy, after the review fixes and before the merge, follow `docs/IMPROVE.md`.
