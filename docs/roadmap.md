# Roadmap

## v0.1.0 – Foundation
- stdio MCP server
- Magento project detection
- Composer metadata hints
- custom module discovery
- bounded, read-only PHP heuristic scan
- workspace path guard

## v0.2.0 – Static analysis (delivered in v0.3.0)
- Magento Coding Standard / PHPCS adapter
- PHPStan adapter
- PHPMD adapter
- normalized finding schema
- command allowlist, timeout and output limits

## v0.3.0 – Magento-aware review (delivered)
- DI / preference / plugin / observer checks
- declarative schema and patch checks
- API and GraphQL review
- MSI and salability review
- EAV and collection performance patterns

## v0.4.0 – Change review (delivered in v0.3.0)
- Git diff inspection
- introduced-by-change attribution
- cross-file context
- finding deduplication and reports (four-section Markdown report, severity sorting and duplicate merging delivered early in v0.1.x)

## v0.3.0 – Full review checklist (delivered)
- 30-category checklist (755 checks) as MCP resources, mapped to 259 rules
- parser-based Magento XML review for 30 file types, optional XSD validation
- phtml escaping/CSP, JavaScript/RequireJS, Hyvä/Alpine, LESS/CSS, GraphQL, composer and infrastructure analyzers
- Hyvä / Luma / Breeze / PWA detection per theme and per file
- secrets never read or printed

## Next
- PHP AST (nikic/php-parser via a PHP runner) for data-flow checks such as N+1 across methods
- version-specific rule sets (2.4.4 to 2.4.8)
- SARIF output

## v1.0.0 – Stable release
- version-specific rules
- comprehensive automated tests
- documented security model
- npm release and version pinning
