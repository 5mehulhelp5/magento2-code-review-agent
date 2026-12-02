import fs from "node:fs/promises";
import path from "node:path";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import type { AppConfig } from "../core/config.js";
import { detectProject, listCustomModules, resolveProjectPath } from "../core/project.js";
import { analyzePhp } from "../analyzers/php-heuristics.js";

function result(data: unknown) {
  return { content: [{ type: "text" as const, text: JSON.stringify(data, null, 2) }] };
}

export function registerTools(server: McpServer, config: AppConfig) {
  server.registerTool(
    "detect_magento_project",
    {
      title: "Detect Magento Project",
      description: "Detect Magento edition hints, PHP constraints, Composer packages and project markers. Does not read env.php contents."
    },
    async () => result(await detectProject(config))
  );

  server.registerTool(
    "get_project_context",
    {
      title: "Get Magento Project Context",
      description: "Return safe, high-level project context from composer.json and known project markers."
    },
    async () => {
      const detected = await detectProject(config);
      return result({
        ...detected,
        reviewProfile: config.reviewProfile,
        reviewScope: "Local source inspection; no production database or remote service access."
      });
    }
  );

  server.registerTool(
    "list_custom_modules",
    {
      title: "List Custom Magento Modules",
      description: "List modules under app/code that contain registration.php."
    },
    async () => result(await listCustomModules(config))
  );

  server.registerTool(
    "review_file",
    {
      title: "Review PHP File",
      description: "Run initial deterministic PHP heuristics against a PHP file inside the configured Magento project. This is not a complete security or quality audit.",
      inputSchema: {
        filePath: z.string().min(1).describe("Path relative to the Magento project root")
      }
    },
    async ({ filePath }) => {
      const absolute = resolveProjectPath(config, filePath);
      if (path.extname(absolute).toLowerCase() !== ".php") {
        throw new Error("Only PHP files are supported by this initial analyzer.");
      }
      const stat = await fs.stat(absolute);
      if (!stat.isFile()) throw new Error("Requested path is not a file.");
      if (stat.size > config.maxFileBytes) {
        throw new Error(`File exceeds configured size limit (${config.maxFileBytes} bytes).`);
      }
      const source = await fs.readFile(absolute, "utf8");
      return result({
        filePath: path.relative(config.projectRoot, absolute).split(path.sep).join("/"),
        findings: analyzePhp(source),
        summary: "Initial heuristic scan only. Validate findings in context; PHPCS, PHPStan, Semgrep and advanced Magento rules are not yet integrated."
      });
    }
  );
}
