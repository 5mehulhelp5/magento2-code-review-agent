# Deployment, modes and configuration files

Load this when a review covers deployment scripts, CI pipelines, Docker or nginx files, `app/etc/config.php`, or questions about production readiness.

## Modes

`default`, `developer`, `production`, `maintenance`.
- Production is the mode for live sites: static files are served from `pub/static` only (deployed ahead of time) and errors go to logs, not to visitors.
- Default mode is not meant for production (static files are generated on request).
- Developer mode is for development, with verbose errors; it is not supported on Adobe Commerce on Cloud.
- Set with `bin/magento deploy:mode:set production`, or `MAGE_MODE` in the web server config.

## Build and deploy order (Composer-based install)

Adobe's performance guide build sequence:

```bash
composer install --no-dev
bin/magento setup:di:compile
composer dump-autoload -o --apcu   # only when APCu is enabled
bin/magento setup:static-content:deploy
```

When the release changes database schema or data, run `bin/magento setup:upgrade --keep-generated` during deployment so generated code and static files from the build are kept. Wrap the switch in `bin/magento maintenance:enable` / `maintenance:disable` when the upgrade needs downtime. The `compact` static content strategy is the most common.

What to flag:
- `composer install` without `--no-dev` in a production build.
- `setup:upgrade` without `--keep-generated` after a separate build step (it discards the compiled code).
- `setup:di:compile` or `setup:static-content:deploy` run on every web node at deploy time instead of once in the build.
- Pipelines that deploy in default or developer mode.

## Configuration files

- `app/etc/config.php`: installed modules, themes and language packs, plus shared configuration. Commit it and use the same file in every environment.
- `app/etc/env.php`: settings for one installation (hosts, ports, database, cache, sessions, keys). It must not be in source control. Sensitive values belong in environment variables or `bin/magento config:sensitive:set`.
- `bin/magento app:config:dump` writes admin configuration into `config.php` and `env.php` (sensitive values excluded). `bin/magento config:set --lock ...` locks a value so it cannot be changed in the admin.

What to flag (never open or print `env.php`, `auth.json` or `.env`; report only that the file is tracked and must be removed and its secrets rotated):
- `env.php`, `auth.json` or `.env` tracked in Git (the project check reports this).
- `config.php` missing from the repository, or modules disabled there without a reason.
- Secrets in `config.xml`, `docker-compose.yml`, CI variables printed to logs, or shell scripts.

## Web server

- Serve the store from `pub/`, not the installation root; otherwise `setup/`, `var/` and other folders are reachable from a browser. The bundled `nginx.conf.sample` already does this when included with `$MAGE_ROOT` set to the installation root.

## CI and containers

- GitHub Actions: never place `${{ github.event.* }}` values (issue titles, PR bodies, branch names) directly in `run:` scripts; pass them through `env:` and quote them. They are attacker-controlled.
- Pin base images and actions to versions or digests, not `latest`.
- Do not bake `auth.json` or keys into images; mount them as build secrets.

## Caches and services

- Full page cache: Varnish or Fastly in production rather than the built-in cache.
- Redis (or Valkey from 2.4.9) for cache, page cache and sessions on separate databases; see the scalability skill's `cron-queues-and-shared-state.md`.
- Cron must be installed and running; MSI needs the `inventory.reservations.updateSalabilityStatus` consumer.

## Sources (checked 2026-12-08)

- https://experienceleague.adobe.com/en/docs/commerce-operations/configuration-guide/setup/application-modes
- https://experienceleague.adobe.com/en/docs/commerce-operations/performance-best-practices/deployment-flow
- https://experienceleague.adobe.com/en/docs/commerce-operations/configuration-guide/deployment/technical-details
- https://experienceleague.adobe.com/en/docs/commerce-operations/configuration-guide/files/deployment-files
- https://experienceleague.adobe.com/en/docs/commerce-operations/installation-guide/tutorials/docroot
- https://experienceleague.adobe.com/en/docs/commerce-operations/configuration-guide/deployment/single-machine
