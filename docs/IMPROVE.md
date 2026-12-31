# Improve the harness

Run this at Deploy, after the review fixes and before the merge.

1. Look at what went wrong on this change: the review's findings, what the person corrected and what the checks caught or missed. Compare the evidence with the final change; identify screenshots, measurements or test results that predate a fix.
2. For a mistake that has happened twice, add the correction to AGENTS.md or docs/REVIEW.md, or suggest a change to docs/STANDARDS.md for the person to make. If a tool can catch it, add it to the checks instead. Use evidence of repetition; do not invent a recurring problem from a single finding.
3. Remove anything out of date.
4. Improve this file, so that the next round makes a better change. Keep this as the last step.
