---
name: magento-msi
description: >-
  Magento 2 Multi-Source Inventory review: source items vs salable quantity, reservations and compensations, stock and sales-channel resolution, PlaceReservationsForSalesEvent, salable-qty services and REST routes, source selection, backorders, configurable and bundle salability, reservation consumers and cron. Use when the user asks about stock checks, overselling, inventory imports or ERP sync, or salable quantity bugs. Checklist category C29. Not for general catalog performance (magento-performance). Never treats raw source quantity as salable quantity.
---

# Magento MSI Review Skill

Distinguish source quantity, reservations, indexed salable quantity, stock and sales-channel assignment. Review use of MSI service contracts, source selection, reservations, backorders, bundle/configurable salability and custom inventory indexing. Never assume raw source quantity equals salable quantity.

Checklist categories: C29 (`get_review_checklist`). Use `review_path` / `review_git_diff` for rule evidence and verify each finding in the code before reporting it.

## References

Read a file only when the review needs it:

- [references/salable-quantity-and-reservations.md](references/salable-quantity-and-reservations.md): when any stock, reservation or source selection question.

Finish with one `format_review_report` call so the answer uses the 4-section report (see the magento-review-report skill).
