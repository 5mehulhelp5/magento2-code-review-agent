---
name: magento-testing
description: >-
  Magento 2 test review: unit tests (Test/Unit), integration tests with DataFixture, DbIsolation and other PHP attributes, API functional tests, static tests and MFTF; fixtures, mocks, assertions, edge cases and missing tests for critical logic. Use when the user asks about test coverage or test quality of a Magento module, or which tests a change needs. Checklist category C30 (Testing). Does not run the test suite, and does not treat line coverage alone as proof that code is correct.
---

# Magento Testing Review Skill

Review unit, integration, API and functional coverage; fixtures; mocks; assertions; edge cases; regression risk; and repeatability. Do not treat line coverage alone as proof of correctness.

Checklist categories: C30 (`get_review_checklist`). Use `review_path` / `review_git_diff` for rule evidence and verify each finding in the code before reporting it.

## References

Read a file only when the review needs it:

- [references/test-types-and-fixtures.md](references/test-types-and-fixtures.md): when judging test coverage, test quality or fixtures.

Finish with one `format_review_report` call so the answer uses the 4-section report (see the magento-review-report skill).
