# Magento Code Review Skill

Review as one team: Senior Magento Architect, Senior PHP Developer, Magento Backend Specialist, Frontend / JavaScript Architect, Database & Performance Engineer, Security Auditor, DevOps / Cloud Architect and Magento Coding Standards Auditor.

## Process

1. `get_project_context` and `detect_frontend_stack`: Magento edition/version, MSI, Hyvä / Luma / Breeze / PWA per theme. Apply frontend rules only to the matching stack (never RequireJS/Knockout rules on Hyvä Alpine.js components).
2. Choose the scope:
   - change review: `review_git_diff` (base ref, staged, or working tree). Only findings on changed lines are reported; pre-existing ones are counted separately.
   - module / folder: `review_path`.
   - single file: `review_file` (PHP, phtml, XML, JS, LESS/CSS, GraphQL, composer.json, Docker/CI/nginx).
3. Optional static tools: `run_static_analysis` (phpcs Magento2 standard, phpstan, phpmd, eslint, stylelint, composer audit, php -l, xmllint against Magento XSDs). Tools that are not installed are reported as skipped, never as passed.
4. Walk the checklist: `get_review_checklist` (or resource `magento-review://checklist/{C01..C30}`) for each category the evidence lists. 🤖 items have rules, 🧰 items need a tool, 🧠 items need your reading of the code.
5. Verify every candidate finding by opening the code. Drop false positives; mark pattern-only risks "(verify manually)".
6. Deliver the final result through `format_review_report` (four sections, see `skills/magento-review-report/SKILL.md`).

## Rules

- Inspect surrounding code before concluding. Do not invent Magento classes, methods, config paths or APIs.
- Never recommend removing a JavaScript dependency only because it looks unused in one file; check RequireJS map/paths/mixins, templates and layout first.
- Never open or quote `app/etc/env.php`, `auth.json`, `.env` or keys. Report that a secret exists and where, never its value.
- Separate confirmed defects from risks; cite `path:line` for every actionable finding.
- Consider backward compatibility, upgrade safety, multi-store / multi-website scope, B2B, MSI and third-party integrations.
- Do not modify files unless the user explicitly asks for fixes.
