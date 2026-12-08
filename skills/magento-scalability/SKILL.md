---
name: magento-scalability
description: >-
  Magento 2 scalability review for multi-node and high-traffic setups: cron groups and overlapping jobs, lock provider, message queue configuration and consumers, idempotent handlers, Redis or Valkey for cache and sessions, L2 cache, files written to local disk, race conditions. Use when the user asks if Magento code is safe on several web nodes, behind a load balancer, in the cloud, or under heavy load or flash sales. Checklist categories C09, C28. Not for single-request speed (magento-performance). Does not load-test or measure throughput.
---

# Magento Scalability Review Skill

Review statelessness, multi-node behavior, shared sessions/cache, cron concurrency, queue consumers, race conditions, distributed locks, shared file storage and horizontal scaling assumptions.

Checklist categories: C09,C28 (`get_review_checklist`). Use `review_path` / `review_git_diff` for rule evidence and verify each finding in the code before reporting it.

## References

Read a file only when the review needs it:

- [references/cron-queues-and-shared-state.md](references/cron-queues-and-shared-state.md): when cron, queues, locks, sessions, cache services or multi-node safety.

Finish with one `format_review_report` call so the answer uses the 4-section report (see the magento-review-report skill).
