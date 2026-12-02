# Architecture

Magento Architect AI is a local stdio MCP server.

- `core/config.ts`: resolves the allowed project root and runtime settings.
- `core/project.ts`: project detection, safe path resolution and custom module discovery.
- `analyzers/php-heuristics.ts`: deterministic starter rules.
- `tools/register.ts`: exposes MCP tools.
- `index.ts`: starts the MCP server over stdio.

The design separates deterministic findings from AI interpretation. Cursor's model can reason over tool evidence and repository context, but the MCP server itself does not call an external LLM API.
