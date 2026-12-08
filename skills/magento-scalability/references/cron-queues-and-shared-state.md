# Cron, message queues, locks and shared state

Load this when a review covers `crontab.xml`, `cron_groups.xml`, queue configuration, consumers, locking, sessions or cache configuration, or asks whether code is safe on several nodes.

## Cron

- `etc/crontab.xml`: `<group id="default">` holding `<job name="unique_id" instance="Class" method="execute"><schedule>*/5 * * * *</schedule></job>`. The schedule can also come from configuration instead of the XML.
- `etc/cron_groups.xml` options: `schedule_generate_every`, `schedule_ahead_for`, `schedule_lifetime` (minutes a job may start late before it counts as missed), `history_cleanup_every`, `history_success_lifetime`, `history_failure_lifetime`, `use_separate_process` (run the group's jobs in their own PHP process).
- A lock provider prevents duplicate cron jobs and groups: `bin/magento setup:config:set --lock-provider=db|zookeeper|file` (default `db`). Adobe recommends Zookeeper when there are several nodes. `file` needs `--lock-file-path`.

What to flag:
- Long-running jobs in the `default` group with no own group or `use_separate_process`, blocking other jobs.
- Jobs that are not safe to run twice at the same time and take no lock of their own.
- Jobs that load whole tables into memory instead of working in batches.

## Message queues

Four files in `etc/`:
- `communication.xml`: topics, each with a `request` (or `schema`); synchronous topics also need a `response`.
- `queue_publisher.xml`: which exchange a topic is published to.
- `queue_topology.xml`: exchanges, bindings and queues.
- `queue_consumer.xml`: consumer `name`, `queue`, `handler`, `consumerInstance`, `connection`, `maxMessages`, `maxIdleTime`, `sleep`, `onlySpawnWhenMessageAvailable`.

The single-file `queue.xml` format is deprecated since 2.2.

Connections: `amqp` when RabbitMQ is configured in `env.php`, `stomp` when ActiveMQ Artemis is, otherwise the MySQL `db` connection. Consumers are started by cron (the consumers runner) or `bin/magento queue:consumers:start <name>`; `env.php` settings `consumers_wait_for_messages` and `only_spawn_when_message_available` control that.

What to flag:
- Slow work (ERP sync, emails in bulk, image processing, exports) done synchronously in a request where a queue topic fits.
- Consumers that are not idempotent; a message can be delivered again after a failure.
- Consumers with no `maxMessages`, so a process runs forever and leaks memory.
- Handlers that swallow exceptions, losing messages silently.

## Shared state across nodes

- Caches and sessions: Redis is configured with `bin/magento setup:config:set --cache-backend=redis ...`, `--page-cache=redis ...` and `--session-save=redis ...`; each needs its own database number (Adobe suggests 0 default cache, 1 page cache, 2 sessions). From 2.4.9 the CLI uses Valkey options instead of Redis; for 2.4.8 and earlier use the Redis ones. The L2 cache (`Magento\Framework\Cache\Backend\RemoteSynchronizedCache`) keeps a local copy and syncs through Redis across nodes.
- Code must not rely on state that only one node sees, such as files written to a node's local disk at runtime and read back on a later request, or a local cache backend that is never invalidated on the other nodes.

What to flag:
- Files written to the local disk and read back on a later request (works on one node, fails behind a load balancer).
- Read-modify-write on shared rows without a transaction or lock (race conditions, for example counters or stock).
- Store-specific behaviour keyed by server hostname or IP.

## Sources (checked 2026-12-08)

- https://experienceleague.adobe.com/en/docs/commerce-operations/configuration-guide/crons/custom-cron-reference
- https://experienceleague.adobe.com/en/docs/commerce-operations/installation-guide/tutorials/lock-provider
- https://developer.adobe.com/commerce/php/development/components/message-queues/configuration
- https://developer.adobe.com/commerce/php/development/components/message-queues/migration
- https://experienceleague.adobe.com/en/docs/commerce-operations/configuration-guide/cache/redis/redis-pg-cache
- https://experienceleague.adobe.com/en/docs/commerce-operations/configuration-guide/cache/redis/redis-session
