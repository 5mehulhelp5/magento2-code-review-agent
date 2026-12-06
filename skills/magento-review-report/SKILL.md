# Magento Review Report Skill

Use this format for the FINAL answer of every review made with this MCP (project, module, file or Git diff).

## Rules

- Inspect actual repository files; never assume an implementation exists.
- Report only verified findings. Mark pattern-only risks "(verify manually)".
- Distinguish **Implemented**, **Partial** and **Missing** features.
- Give exact file paths and line numbers (`path/to/File.php:42`).
- Prioritize security, reliability and production readiness.
- Be concise: one row per issue, no duplicates (merge repeated occurrences into one row).
- Do not modify files during a review unless the user asks for fixes.
- Never print secrets (env.php, auth.json, .env, keys): name the file and line only.
- Findings from external tools keep their `[phpcs]`, `[phpstan]`... prefix.

## Severity

🔴 Critical · 🟠 High · 🟡 Medium · 🔵 Low · 🟢 Good

Assessment ratings: 🟢 Good · 🟡 Fair · 🟠 Weak · 🔴 Poor. Roadmap priorities: P0 (now) to P3 (later).

## How

1. Collect evidence with `get_project_context`, `detect_frontend_stack`, then `review_git_diff`, `review_path` or `review_file`, optionally `run_static_analysis`, plus direct file reading.
2. Walk the relevant checklist categories (`get_review_checklist`) and verify every candidate finding against the code.
3. Call `format_review_report` with findings, assessment, roadmap and next steps (max 5).
4. Return its Markdown unchanged. Without the tool, write exactly this layout:

```markdown
# <Title> Review Report

**Scope:** <what was reviewed>

**Legend:** 🔴 Critical · 🟠 High · 🟡 Medium · 🔵 Low · 🟢 Good

## 1. Review Findings

| # | Severity | File | Issue / Gap | Impact | Recommended Fix |
|---|----------|------|-------------|--------|-----------------|
| 1 | 🔴 Critical | `path/to/File.php:42` | **Missing:** <issue> | <impact> | <fix> |

**Totals:** 🔴 Critical: n · 🟠 High: n · ...

## 2. Overall Assessment

| Metric | Result |
|--------|--------|
| Architecture | 🟢 Good / 🟡 Fair / 🟠 Weak / 🔴 Poor — <one line> |
| Security | ... |
| Code Quality | ... |
| Test Coverage | ... |
| Documentation | ... |
| Production Readiness | ... |

## 3. Roadmap Recommendations

| Priority | Feature / Improvement | Expected Benefit |
|----------|-----------------------|------------------|
| 🔴 P0 | <item> _(Missing)_ | <benefit> |

## 4. Next Steps

1. <top action, in implementation order>
2. ...
(maximum 5)
```
