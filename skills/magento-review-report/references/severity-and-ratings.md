# Choosing severity, ratings and priorities

Load this when you are about to call `format_review_report` and need to decide severities, assessment ratings, roadmap priorities or status labels.

## Severity of a finding

| Severity | Use when |
|----------|----------|
| 🔴 Critical | Exploitable security hole (SQL injection, XSS on a reachable page, missing ACL on admin or API data, secret committed to Git), data loss or corruption, or a defect that breaks checkout or order placement. |
| 🟠 High | Confirmed defect with real impact that is not immediately exploitable or catastrophic: wrong salable quantity logic, plugin that never runs (final or non-public target), uncacheable catalog pages, N+1 on a large listing, missing CSRF protection on a state-changing action. |
| 🟡 Medium | Maintainability or performance problem with moderate impact: ObjectManager in business code, around plugin where an after plugin fits, missing indexes on filtered columns, logic in templates. |
| 🔵 Low | Coding standard, naming, documentation, small cleanups; pattern-only matches you could not confirm (mark them "(verify manually)"). |
| 🟢 Good | Something done well that the team should keep. Use sparingly. |

Rules:
- Confirm every Critical, High and Medium row by reading the code; a rule match alone is not enough. Low rows can be confirmed or dropped from their Evidence column.
- One row per issue. Repeated occurrences go in one row; the renderer also merges rows with the same file and issue text and lists all their lines.
- Keep the evidence's analyzer prefix (`[phpcs]`, `[phpstan]`, `[xmllint]`...) in the issue text for findings from external tools.
- Missing analyzers are "not run", never "passed".

## Status labels

Use `status` when the row is about a feature or practice, not a bug:
- `implemented`: present and working as intended.
- `partial`: present but incomplete (for example the whitelist exists but is stale).
- `missing`: not present at all.

## Assessment ratings

| Rating | Meaning |
|--------|---------|
| 🟢 Good | No findings above Low in this area. |
| 🟡 Fair | Medium findings, or a single High that is easy to fix. |
| 🟠 Weak | Several High findings, or gaps that block safe changes (for example no tests on critical logic). |
| 🔴 Poor | Any Critical finding in this area, or the area is unusable in production. |
| ⚪ Not assessed | You did not review this area. Say so instead of guessing. |

Production Readiness is never better than the worst of Security and Architecture.

## Roadmap priorities

| Priority | When |
|----------|------|
| 🔴 P0 | Now, before the next release: every Critical, and High items that affect customers. |
| 🟠 P1 | Next sprint: remaining High items and missing tests for critical logic. |
| 🟡 P2 | Planned improvements: Medium items. |
| 🔵 P3 | Later: Low items and nice-to-haves. |

## Next steps

At most five, in the order a developer should do them, each naming the file or area (for example "Bind the coupon value in Quote.php:58").
