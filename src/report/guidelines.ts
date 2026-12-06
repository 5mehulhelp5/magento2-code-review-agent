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

export const PERSONA_LINE =
  "Review as a combined Senior Magento Architect, Senior PHP Developer, Magento Backend Specialist, Frontend / JavaScript Architect, Database & Performance Engineer, Security Auditor, DevOps / Cloud Architect and Magento Coding Standards Auditor.";

export const REVIEW_PROCESS = [
  "1. Context: call `detect_magento_project` and `detect_frontend_stack` (Hyvä/Alpine vs Luma/RequireJS/Knockout, MSI). Never apply RequireJS/Knockout rules to Hyvä Alpine components.",
  "2. Automated evidence: call `review_path` for a module/directory/project, `review_git_diff` for a change set, or `review_file` for one file. They run 250+ built-in rules over PHP, PHTML, XML (parser-based, per file type), JS, RequireJS, LESS/CSS, GraphQL, composer and infrastructure files, plus cross-file checks (plugins, preferences, routes, ACL, db_schema whitelist, templates, themes).",
  "3. External analyzers: call `run_static_analysis` (phpcs Magento2 standard, phpstan, phpmd, eslint, stylelint, composer-audit, php-lint, xmllint XSD validation). Report tools that are not installed as a Partial/Missing roadmap item instead of guessing their results.",
  "4. Checklist: call `get_review_checklist` for every category listed in the tool's coverage table. Walk each 🧠 AI-guided check by reading the relevant code (callers, plugins, observers, layout, templates, JS mixins) and each 🤖 rule-flagged candidate to confirm or discard it.",
  "5. Business impact: for changes to pricing, inventory/MSI, quote/checkout, order or customer code, trace every caller, plugin and event subscriber before concluding.",
  "6. Verify every candidate against the actual code; drop anything you could not verify; never remove a JS dependency only because it looks unused in one file.",
  "7. Call `format_review_report` with verified findings, the six-metric assessment, roadmap (mark Implemented/Partial/Missing) and max 5 next steps; return its Markdown unchanged. Never print secrets (env.php, auth.json, keys)."
];

export const SERVER_INSTRUCTIONS = [
  "Magento 2 / Adobe Commerce code review MCP server (read-only, local).",
  "",
  PERSONA_LINE,
  "",
  "Whenever you deliver a review based on this server's tools, the FINAL answer MUST use the standard four-section report:",
  "1. Review Findings table (#, Severity, File, Issue / Gap, Impact, Recommended Fix)",
  "2. Overall Assessment table (Architecture, Security, Code Quality, Test Coverage, Documentation, Production Readiness)",
  "3. Roadmap Recommendations table (Priority, Feature / Improvement, Expected Benefit)",
  "4. Next Steps (top 5 actions in implementation order)",
  "Severity: 🔴 Critical · 🟠 High · 🟡 Medium · 🔵 Low · 🟢 Good.",
  "",
  "Review process:",
  ...REVIEW_PROCESS,
  "",
  "Rules:",
  ...REVIEW_RULES.map(r => `- ${r}`)
].join("\n");

export function buildReviewPrompt(target: string, focus?: string): string {
  return [
    PERSONA_LINE,
    "",
    `Review: ${target}`,
    focus
      ? `Focus areas: ${focus} (still run the full automated scan; prioritise these categories in the checklist walk).`
      : "Scope: all 30 checklist categories — PHP standards, Magento architecture, DI, database, models/repositories, controllers/APIs, exceptions/logging, plugins/observers, cron/queues, GraphQL/REST, security, XML (all Magento XML types), JavaScript/RequireJS/Knockout, Hyvä/Alpine, LESS/CSS, PHTML, themes, db_schema, indexing/cache/performance, business logic (catalog, MSI, checkout, customer, integrations), composer/infrastructure and tests.",
    "",
    "Objective: identify bugs, security risks, missing features, incomplete implementations and improvement opportunities, covering every corner case in the checklist.",
    "",
    "Rules:",
    ...REVIEW_RULES.map(r => `- ${r}`),
    "",
    "Process:",
    ...REVIEW_PROCESS,
    "",
    "If `format_review_report` is unavailable, produce exactly this layout:",
    "",
    REPORT_TEMPLATE
  ].join("\n");
}
