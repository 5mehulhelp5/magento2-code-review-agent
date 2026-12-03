# Magento Code Review Skill

Review changes in the context of the target Magento / Adobe Commerce version.

- Inspect relevant surrounding code before making conclusions.
- Prefer supported Magento service contracts and dependency injection.
- Separate confirmed defects from risks requiring manual verification.
- Do not invent Magento classes, methods, configuration paths or APIs.
- Cite file paths and line numbers for every actionable finding.
- Do not modify files unless the user explicitly asks for fixes.
- Consider backward compatibility, business behavior and third-party integrations.
- Deliver the final result in the four-section report format from `skills/magento-review-report/SKILL.md` (use the `format_review_report` tool).
