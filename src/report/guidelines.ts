/**
 * Shared review rules and output template. Used by the server instructions,
 * the `magento_code_review` prompt and skills/magento-review-report/SKILL.md.
 */

export const REVIEW_RULES = [
  "Inspect actual repository files before every conclusion; never assume an implementation exists.",
  "Report only verified findings. Mark pattern-only or context-dependent risks as requiring manual verification instead of stating them as defects.",
  "Distinguish Implemented, Partial (partially implemented) and Missing features.",
  "Include exact file paths (relative to the project root) and line numbers wherever possible.",
  "Prioritize security, reliability and production readiness.",
  "Be concise: one row per issue, no lengthy explanations, no duplicate findings (merge repeated occurrences of the same issue into one row).",
  "Do not modify files during a review unless the user explicitly asks for fixes."
] as const;

export const REPORT_TEMPLATE = `# <Title> Review Report

**Scope:** <what was reviewed>

**Legend:** 🔴 Critical · 🟠 High · 🟡 Medium · 🔵 Low · 🟢 Good

## 1. Review Findings

| # | Severity | File | Issue / Gap | Impact | Recommended Fix |
|---|----------|------|-------------|--------|-----------------|
| 1 | 🔴 Critical | \`path/to/File.php:42\` | **Missing:** <issue> | <impact> | <fix> |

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
(maximum 5)`;

export const SERVER_INSTRUCTIONS = [
  "Magento 2 / Adobe Commerce code review MCP server (read-only, local).",
  "",
  "Whenever you deliver a review based on this server's tools, the FINAL answer MUST use the standard four-section report:",
  "1. Review Findings table (#, Severity, File, Issue / Gap, Impact, Recommended Fix)",
  "2. Overall Assessment table (Architecture, Security, Code Quality, Test Coverage, Documentation, Production Readiness)",
  "3. Roadmap Recommendations table (Priority, Feature / Improvement, Expected Benefit)",
  "4. Next Steps (top 5 actions in implementation order)",
  "Severity: 🔴 Critical · 🟠 High · 🟡 Medium · 🔵 Low · 🟢 Good.",
  "",
  "Preferred flow: gather evidence with the review tools, then call `format_review_report` with the verified findings, assessment, roadmap and next steps, and return its Markdown output as the final answer without rewording it.",
  "",
  "Rules:",
  ...REVIEW_RULES.map(r => `- ${r}`)
].join("\n");

export function buildReviewPrompt(target: string, focus?: string): string {
  return [
    "Act as a Senior Magento 2 / Adobe Commerce, PHP, Node.js and TypeScript architect.",
    "",
    `Review: ${target}`,
    focus ? `Focus areas: ${focus}` : "Focus areas: security, architecture, reliability, performance, MSI, schema, DI / plugins, tests and production readiness.",
    "",
    "Objective: identify bugs, security risks, missing features, incomplete implementations and improvement opportunities.",
    "",
    "Rules:",
    ...REVIEW_RULES.map(r => `- ${r}`),
    "",
    "Where relevant, consider PHPCS (Magento Coding Standard), PHPStan, PHPMD, dependency injection, plugins, declarative schema validation, MSI checks, Git diff reviews, automated tests, CI/CD and security hardening.",
    "",
    "Process:",
    "1. Use `detect_magento_project`, `list_custom_modules` and `review_file` (plus your own file reading) to collect evidence.",
    "2. Verify each candidate finding against the actual code; drop anything you could not verify.",
    "3. Call `format_review_report` with the verified data.",
    "4. Return the tool's Markdown output as your final answer, unchanged. If the tool is unavailable, produce exactly this layout:",
    "",
    REPORT_TEMPLATE
  ].join("\n");
}
