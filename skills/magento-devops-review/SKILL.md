# Magento DevOps, Composer and Infrastructure Review Skill

Checklist category C30 (plus cache/indexing items in C28).

- composer.json / composer.lock: version constraints, `magento/*` and `hyva-themes/*` alignment, dev packages in require, abandoned or insecure packages (`run_static_analysis` with `composer-audit`), lock file present and in sync, module `registration.php` and `etc/module.xml` match composer `autoload`.
- `app/etc/config.php`: modules enabled as intended; `app/etc/env.php`, `auth.json` and `.env` must not be tracked in Git. Never read or print them; report only that the file is tracked and must be rotated.
- Docker / docker-compose / CI (GitHub Actions, GitLab, Bitbucket) / nginx / shell scripts: pinned images, no secrets in env or args, production mode, static content deploy, `setup:upgrade --keep-generated`, health checks, GHA script injection via `${{ github.event.* }}`, nginx `pub/` docroot and blocked `setup`/`update`.
- Cache and deployment: full page cache, Varnish/Fastly, Redis for cache and sessions, OpenSearch, cron and queue consumers in production.
