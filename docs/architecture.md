# Architecture

Magento Architect AI is a local stdio MCP server.

- `core/config.ts`: resolves the allowed project root and runtime settings.
- `core/project.ts`: project detection, safe path resolution and custom module discovery.
- `analyzers/php-heuristics.ts`: deterministic starter rules.
- `tools/register.ts`: exposes MCP tools and the `magento_code_review` prompt.
- `report/format.ts`: renders the four-section review report (findings, assessment, roadmap, next steps), sorts by severity and merges duplicates.
- `report/schema.ts`: zod input schema for `format_review_report`.
- `report/guidelines.ts`: shared review rules, report template, server instructions and prompt text.
- `index.ts`: starts the MCP server over stdio and sends the report-format instructions to the client.

The design separates deterministic findings from AI interpretation. Cursor's model can reason over tool evidence and repository context, but the MCP server itself does not call an external LLM API.
