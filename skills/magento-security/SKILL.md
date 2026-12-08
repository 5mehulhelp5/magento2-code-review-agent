---
name: magento-security
description: >-
  Magento 2 security review: output escaping and XSS, CSP and inline scripts, SQL built from input, CSRF and form keys, admin ACL and ADMIN_RESOURCE, web API anonymous/self access, file and path handling, SSRF, unserialize, secrets and PII in logs. Use when the user asks for a security audit, pentest-style code review, or about XSS, SQL injection, CSRF, ACL or leaked credentials in Magento code. Checklist categories C11, C21, C25. Not for dependency CVE scanning alone (magento-devops-review runs composer audit). Separates exploitable paths from pattern-only warnings, never reads or prints secret values, does not attack a live site.
---

# Magento Security Review Skill

Check input validation, output escaping, SQL construction, ACL, authorization, CSRF, SSRF, file operations, deserialization, secrets, PII logging, upload handling and API token handling. Distinguish exploitable paths from pattern-only warnings.

Checklist categories: C11,C21,C25 (`get_review_checklist`). Use `review_path` / `review_git_diff` for rule evidence and verify each finding in the code before reporting it.

## References

Read a file only when the review needs it:

- [references/output-escaping-and-csp.md](references/output-escaping-and-csp.md): when templates, HTML built in PHP, inline scripts or csp_whitelist.xml.
- [references/request-and-access-safety.md](references/request-and-access-safety.md): when controllers, admin ACL, web API access, SQL, files, outbound calls or secrets.

Finish with one `format_review_report` call so the answer uses the 4-section report (see the magento-review-report skill).
