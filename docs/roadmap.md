# Roadmap

## v0.1.0 – Foundation
- stdio MCP server
- Magento project detection
- Composer metadata hints
- custom module discovery
- bounded, read-only PHP heuristic scan
- workspace path guard

## v0.2.0 – Static analysis
- Magento Coding Standard / PHPCS adapter
- PHPStan adapter
- PHPMD adapter
- normalized finding schema
- command allowlist, timeout and output limits

## v0.3.0 – Magento-aware review
- DI / preference / plugin / observer checks
- declarative schema and patch checks
- API and GraphQL review
- MSI and salability review
- EAV and collection performance patterns

## v0.4.0 – Change review
- Git diff inspection
- introduced-by-change attribution
- cross-file context
- finding deduplication and reports (four-section Markdown report, severity sorting and duplicate merging delivered early in v0.1.x)

## v1.0.0 – Stable release
- version-specific rules
- comprehensive automated tests
- documented security model
- npm release and version pinning
