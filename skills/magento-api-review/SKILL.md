---
name: magento-api-review
description: >-
  Magento 2 REST, SOAP and GraphQL review: webapi.xml routes and resource access (anonymous, self, ACL), forced parameters, service interface docblocks, schema.graphqls, resolvers and batch resolvers, GraphQL exceptions and cache identities, and outbound integrations (timeouts, retries, idempotency). Use when the user asks to review a Magento API endpoint, resolver, headless/PWA backend or third-party integration. Checklist categories C06, C10, C15. Not for storefront templates (magento-frontend-review). Does not call live endpoints or use credentials.
---

# Magento API Review Skill

Review REST and GraphQL contracts, resolver efficiency, input validation, authorization, response shape, idempotency, timeout/retry behavior, error handling, versioning and integration observability.

Checklist categories: C06,C10,C15 (`get_review_checklist`). Use `review_path` / `review_git_diff` for rule evidence and verify each finding in the code before reporting it.

## References

Read a file only when the review needs it:

- [references/rest-webapi.md](references/rest-webapi.md): when webapi.xml routes, access and service interface docblocks.
- [references/graphql.md](references/graphql.md): when schema.graphqls, resolvers, GraphQL errors or caching.

Finish with one `format_review_report` call so the answer uses the 4-section report (see the magento-review-report skill).
