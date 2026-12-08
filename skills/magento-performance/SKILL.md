---
name: magento-performance
description: >-
  Magento 2 performance review: full page cache breakers (cacheable=false), cache tags and HTTP context, private content sections, GraphQL query cache, N+1 loads, collections without paging, EAV attribute loading, observers and plugins on hot paths, remote calls in requests, indexer and mview setup. Use when the user asks why a Magento page, checkout, API, cron or import is slow, or wants a performance or caching review. Checklist categories C04, C22, C28. Not for multi-node or queue design (magento-scalability). States likely impact only and never claims measured timings without profiling data.
---

# Magento Performance Review Skill

Check query count, N+1 patterns, collection loading, EAV attribute loading, repeated repository calls, cache behavior, expensive loops, synchronous external calls, memory usage and queue suitability. Explain the likely runtime impact and avoid claiming measured performance without profiling evidence.

Checklist categories: C04,C22,C28 (`get_review_checklist`). Use `review_path` / `review_git_diff` for rule evidence and verify each finding in the code before reporting it.

## References

Read a file only when the review needs it:

- [references/caching.md](references/caching.md): when layout cacheable flags, cache tags, private content or GraphQL caching.
- [references/data-access-and-indexing.md](references/data-access-and-indexing.md): when collections, loops, queries, observers on hot paths or indexers.

Finish with one `format_review_report` call so the answer uses the 4-section report (see the magento-review-report skill).
