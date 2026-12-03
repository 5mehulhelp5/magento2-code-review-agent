import fs from "node:fs/promises";
import path from "node:path";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import type { AppConfig } from "../core/config.js";
import { detectProject, listCustomModules, resolveProjectPath } from "../core/project.js";
import { analyzePhp, type ReviewFinding } from "../analyzers/php-heuristics.js";
import { renderFindingsTable, renderReviewReport, type ReportFinding } from "../report/format.js";
import { buildReviewPrompt } from "../report/guidelines.js";
import { reviewReportShape } from "../report/schema.js";

function result(data: unknown) {
  return { content: [{ type: "text" as const, text: JSON.stringify(data, null, 2) }] };
}

function markdown(text: string) {
  return { content: [{ type: "text" as const, text }] };
}

const HEURISTIC_NOTE =
  "Initial heuristic scan only. Validate findings in context; PHPCS, PHPStan, Semgrep and advanced Magento rules are not yet integrated.";

export function toReportFinding(file: string, f: ReviewFinding): ReportFinding {
  return {
    severity: f.severity === "info" ? "low" : f.severity,
    file,
    line: f.line,
    issue: f.requiresManualVerification ? `${f.title} (verify manually)` : f.title,
    impact: f.explanation,
    fix: f.recommendation
  };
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
        filePath: z.string().min(1).describe("Path relative to the Magento project root"),
        format: z
          .enum(["markdown", "json"])
          .default("markdown")
          .describe("markdown: Review Findings table in the standard report layout; json: raw findings")
      }
    },
    async ({ filePath, format }) => {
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
      const relative = path.relative(config.projectRoot, absolute).split(path.sep).join("/");
      const findings = analyzePhp(source);
      if (format === "json") {
        return result({ filePath: relative, findings, summary: HEURISTIC_NOTE });
      }
      const table = renderFindingsTable(findings.map(f => toReportFinding(relative, f)));
      return markdown(`${table}\n> ${HEURISTIC_NOTE}\n`);
    }
  );

  server.registerTool(
    "format_review_report",
    {
      title: "Format Review Report",
      description:
        "Render the final review as Markdown in the standard four-section layout: 1. Review Findings, 2. Overall Assessment, 3. Roadmap Recommendations, 4. Next Steps. Sorts by severity, merges duplicates and caps Next Steps at 5. Pass verified findings only, then return the output unchanged as the final answer.",
      inputSchema: reviewReportShape
    },
    async report => markdown(renderReviewReport(report))
  );

  server.registerPrompt(
    "magento_code_review",
    {
      title: "Magento Code Review (structured report)",
      description:
        "Review a Magento 2 / Adobe Commerce project, module, file or diff and answer in the standard four-section report format.",
      argsSchema: {
        target: z.string().optional().describe("What to review, e.g. app/code/Vendor/Module, a file path or 'current git diff'. Defaults to the whole project."),
        focus: z.string().optional().describe("Optional focus areas, e.g. 'security, MSI'")
      }
    },
    ({ target, focus }) => ({
      messages: [
        {
          role: "user" as const,
          content: { type: "text" as const, text: buildReviewPrompt(target?.trim() || "the entire project", focus?.trim() || undefined) }
        }
      ]
    })
  );
}
