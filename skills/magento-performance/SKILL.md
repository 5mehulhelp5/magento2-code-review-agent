# Magento Performance Review Skill

Check query count, N+1 patterns, collection loading, EAV attribute loading, repeated repository calls, cache behavior, expensive loops, synchronous external calls, memory usage and queue suitability. Explain the likely runtime impact and avoid claiming measured performance without profiling evidence.

Checklist categories: C04,C22,C28 (`get_review_checklist`). Use `review_path` / `review_git_diff` for rule evidence and verify each finding in the code before reporting it.
