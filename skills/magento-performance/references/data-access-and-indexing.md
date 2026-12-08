# Data access, indexing and event scope

Load this when a review covers collections, repositories in loops, queries, observers on frequent events, or custom indexers.

## Loading data

- Do not load models one by one in a loop. Load the set with a collection (or one repository `getList()` with search criteria) and filter in SQL.
- Add indexes for foreign keys and for columns used in `WHERE` clauses, and only where needed; every index slows writes.
- Every table needs a primary key.
- Use InnoDB.
- Prefer area-specific observers and plugins; a global observer on a frequent event runs on every area, including REST, GraphQL and cron.

What to flag (state the likely impact, never invent timings):
- `->load($id)` or `getById()` inside `foreach` over another collection: one query per row (N+1).
- A collection iterated without `setPageSize()` / paging on data that grows (orders, customers, products).
- `count()` on an unloaded collection where only the total is needed. `getSize()` runs a `COUNT` query; `count()` loads every row first.
- `addAttributeToSelect('*')` on EAV collections when a few attributes are used.
- Remote HTTP calls in observers, plugins or blocks on page requests. Move them to a queue or cron, or cache the result.

## Indexers and mview

- Two modes: Update on Save (index updated right after the data changes) and Update by Schedule (cron processes changes in batches).
- Update by Schedule uses mview. `etc/mview.xml` declares a `view` whose `subscriptions` list the tables (`name`) and the id column (`entity_column`) to watch. The framework creates MySQL `AFTER` `INSERT`/`UPDATE`/`DELETE` triggers that write ids into a changelog table named after the view with a `_cl` suffix (columns `version_id`, `entity_id`). Cron then calls `Magento\Framework\Mview\ViewInterface::update`, which passes the changed ids to the indexer's `execute` method.

What to flag:
- A custom indexer whose mview subscription misses a table that feeds it (index goes stale in schedule mode).
- Full reindex triggered from a save path (`reindexAll()` inside a plugin or observer).

## Sources (checked 2026-12-08)

- https://developer.adobe.com/commerce/php/best-practices/extensions/security
- https://developer.adobe.com/commerce/php/development/components/indexing/
