---
name: magento-architecture
description: >-
  Magento 2 architecture and design review: module boundaries, service contracts and repositories, dependency injection, factories and proxies, preferences, virtual types, plugins (interceptors), observers, extension attributes and backward compatibility of @api code. Use when the user asks whether a module is well designed, extensible or upgrade-safe, why a plugin does not run, or whether to use a plugin, observer or preference. Checklist categories C02, C03, C05, C08. Not for XSD or XML syntax problems (magento-xml-review) or query speed (magento-performance). Read-only, ends in the 4-section report.
---

# Magento Architecture Review Skill

Review module boundaries, service contracts, DI, factories, repositories, plugins, observers, preferences, virtual types, extension attributes, backward compatibility and framework API usage.

Checklist categories: C02,C03,C05,C08 (`get_review_checklist`). Use `review_path` / `review_git_diff` for rule evidence and verify each finding in the code before reporting it.

## References

Read a file only when the review needs it:

- [references/di-and-plugins.md](references/di-and-plugins.md): when constructors, di.xml, factories, proxies, plugins, observers or areas.
- [references/service-contracts.md](references/service-contracts.md): when Api interfaces, repositories, extension attributes or @api compatibility.

Finish with one `format_review_report` call so the answer uses the 4-section report (see the magento-review-report skill).
