---
name: magento-xml-review
description: >-
  Magento 2 XML configuration review, parsed and validated against the real Magento XSD, never read as plain text: di.xml, events.xml, routes.xml, webapi.xml, acl.xml, system.xml, config.xml, crontab.xml, db_schema.xml, layout, ui_component, indexer, mview, queue files, extension_attributes, widget, csp_whitelist and more. Use when the user asks to check Magento XML, an XSD or URN error, plugin or preference declarations, layout handles or file placement by area. Checklist categories C12 to C17. Not for PHP logic behind the XML (magento-architecture). Needs vendor/magento present for XSD validation.
---

# Magento XML Review Skill

Checklist categories C12–C17 (`get_review_checklist` with `C12`..`C17`).

- Never review XML as plain text. `review_file` / `review_path` parse it, detect its type (di, events, routes, webapi, acl, system, config, crontab, db_schema, layout, ui_component, indexer, mview, communication, queue_*, extension_attributes, widget, email_templates, csp_whitelist, ...) and check root element and URN.
- Validate against the real Magento XSD: runs by default inside `review_path` / `review_git_diff` (xmllint, or PHP ext-dom when xmllint is missing; URN→XSD map built from `vendor/magento`).
- Cross-file checks run automatically on a path or diff review: classes and methods referenced in XML exist (PSR-4 + composer autoload), plugins on final classes/methods or non-public methods, preference conflicts, duplicate frontNames, observers/plugins with the same name, ACL resources used but not defined, db_schema without whitelist, layout templates and JS components that do not resolve.
- Confirm area scope (global vs frontend/adminhtml/webapi_rest/graphql) and sortOrder intent by reading the code.

## References

Read a file only when the review needs it:

- [references/xml-files-and-schemas.md](references/xml-files-and-schemas.md): when confirming a file's location, root element and schema URN, or what is checked automatically.

Finish with one `format_review_report` call so the answer uses the 4-section report (see the magento-review-report skill).
