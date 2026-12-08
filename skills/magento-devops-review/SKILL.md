---
name: magento-devops-review
description: >-
  Magento 2 DevOps and deployment review: composer.json and composer.lock, composer audit, module registration, app/etc/config.php, production mode, build and deploy commands (di:compile, static-content:deploy, setup:upgrade --keep-generated), nginx docroot, Docker, CI pipelines, cache services and cron. Use when the user asks to check Magento CI/CD, Docker, deployment scripts, composer setup or production readiness. Checklist category C30 (infrastructure) and cache items in C28. Reports only that env.php, auth.json or .env is tracked in Git, never their contents.
---

# Magento DevOps, Composer and Infrastructure Review Skill

Checklist category C30 (plus cache/indexing items in C28).

- composer.json / composer.lock: version constraints, `magento/*` and `hyva-themes/*` alignment, dev packages in require, abandoned or insecure packages (`run_static_analysis` with `composer-audit`), lock file present and in sync, module `registration.php` and `etc/module.xml` match composer `autoload`.
- `app/etc/config.php`: modules enabled as intended; `app/etc/env.php`, `auth.json` and `.env` must not be tracked in Git. Never read or print them; report only that the file is tracked and must be rotated.
- Docker / docker-compose / CI (GitHub Actions, GitLab, Bitbucket) / nginx / shell scripts: pinned images, no secrets in env or args, production mode, static content deploy, `setup:upgrade --keep-generated`, health checks, GHA script injection via `${{ github.event.* }}`, nginx `pub/` docroot and blocked `setup`/`update`.
- Cache and deployment: full page cache, Varnish/Fastly, Redis for cache and sessions, OpenSearch, cron and queue consumers in production.

## References

Read a file only when the review needs it:

- [references/deployment-and-configuration.md](references/deployment-and-configuration.md): when deploy scripts, CI, Docker, nginx, modes or config.php/env.php handling.

Finish with one `format_review_report` call so the answer uses the 4-section report (see the magento-review-report skill).
