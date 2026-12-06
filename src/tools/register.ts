import fs from "node:fs/promises";
import path from "node:path";
import { ResourceTemplate, type McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import type { AppConfig } from "../core/config.js";
import { detectProject, listCustomModules, resolveProjectPath } from "../core/project.js";
import { detectFrontend } from "../core/frontend.js";
import { RUNNERS, type RunnerName } from "../core/runners.js";
import { fileKind } from "../core/files.js";
import type { FileKind, ReviewFinding } from "../analyzers/types.js";
import { coverageFor, NEVER_READ, runReview, type ReviewResult } from "../engine.js";
import { CHECKLIST, coverageStats, findCategory, renderChecklist, renderRules } from "../checklist/catalog.js";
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
  "Automated evidence only: rule-flagged items marked (verify manually) are candidates. Confirm each in context, walk the AI-guided checklist items, then call format_review_report.";

const SEVERITY_RANK: Record<string, number> = { critical: 0, high: 1, medium: 2, low: 3, info: 4 };

export function toReportFinding(file: string, f: ReviewFinding): ReportFinding {
  const prefix = f.source && f.source !== "built-in" ? `[${f.source}] ` : "";
  return {
    severity: f.severity === "info" ? "low" : f.severity,
    file: f.file ?? file,
    line: f.line,
    issue: `${prefix}${f.requiresManualVerification ? `${f.title} (verify manually)` : f.title}`,
    impact: f.explanation,
    fix: f.recommendation
  };
}

const FILE_TYPES = ["php", "phtml", "xml", "js", "requirejs-config", "html", "less", "css", "graphqls", "composer", "json", "dockerfile", "compose", "workflow", "shell", "nginx", "htaccess", "gitignore", "other"] as const;

function renderEvidence(r: ReviewResult, maxRows: number): string {
  const out: string[] = ["# Automated Review Evidence", ""];
  out.push(`**Scope:** ${r.scope}`);
  const fe = r.frontend;
  out.push(
    `**Frontend:** ${fe.projectStack}${fe.hyvaVersion ? ` (Hyvä ${fe.hyvaVersion})` : ""}${fe.themes.length ? ` · themes: ${fe.themes.map(t => `${t.code}=${t.stack}`).join(", ")}` : ""} · **MSI:** ${fe.msiInstalled ? "installed" : "not detected"}`
  );
  const kinds = Object.entries(r.kinds).map(([k, n]) => `${k} ${n}`).join(" · ");
  out.push(`**Files reviewed:** ${kinds || "none"}`);
  if (r.runnerResults.length) out.push(`**External analyzers:** ${r.runnerResults.map(x => `${x.tool} ${x.status === "ok" ? "✓" : `— ${x.status}`}`).join(" · ")}`);
  out.push("");
  const sorted = [...r.findings].sort((a, b) => SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity]);
  const shown = sorted.slice(0, maxRows);
  out.push(renderFindingsTable(shown.map(f => toReportFinding(f.file ?? "", f))).replace("## 1. Review Findings", "## Candidate Findings"));
  if (sorted.length > shown.length) out.push(`> ${sorted.length - shown.length} lower-severity finding(s) not shown; raise maxFindings or narrow the path.`, "");
  const cov = coverageFor(r);
  if (cov.length) {
    out.push("## Checklist coverage for this scope", "", "| Category | 🤖 Rule-assisted checks | Rule hits | 🧠 AI-guided checks to verify |", "|----------|------------------|-----------|-------------------------|");
    for (const c of cov) out.push(`| ${c.category.id} ${c.category.title} | ${c.ruleItems} | ${c.findings} | ${c.aiItems} |`);
    out.push("", "Call `get_review_checklist` with each category id above and verify every 🧠 item before the final report.", "");
  }
  for (const x of r.runnerResults) if (x.status !== "ok") out.push(`> ${x.tool}: ${x.message}`);
  for (const n of r.notes) out.push(`> ${n}`);
  out.push(`> ${HEURISTIC_NOTE}`, "");
  return out.join("\n");
}

function jsonEvidence(r: ReviewResult, maxRows: number) {
  return {
    scope: r.scope,
    frontend: r.frontend,
    kinds: r.kinds,
    files: r.files.length,
    findings: r.findings.slice(0, maxRows),
    totalFindings: r.findings.length,
    runners: r.runnerResults.map(x => ({ tool: x.tool, status: x.status, message: x.message, findings: x.findings.length })),
    coverage: coverageFor(r).map(c => ({ category: c.category.id, title: c.category.title, ruleHits: c.findings, aiGuidedChecks: c.aiItems })),
    notes: [...r.notes, HEURISTIC_NOTE]
  };
}

const runnerEnum = z.enum(RUNNERS as [RunnerName, ...RunnerName[]]);
const formatArg = z.enum(["markdown", "json"]).default("markdown").describe("markdown: evidence report with candidate findings and checklist coverage; json: raw findings");
const maxFindingsArg = z.number().int().positive().max(5000).default(300).describe("Maximum findings to include (highest severity first)");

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
      description: "Return safe, high-level project context from composer.json, known project markers and the detected frontend stack."
    },
    async () => {
      const detected = await detectProject(config);
      const frontend = await detectFrontend(config.projectRoot);
      return result({
        ...detected,
        frontend,
        reviewProfile: config.reviewProfile,
        checklist: coverageStats(),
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
    "detect_frontend_stack",
    {
      title: "Detect Frontend Stack",
      description: "Detect Hyvä/Alpine.js vs Luma (RequireJS/Knockout), Breeze or PWA Studio per theme, plus Hyvä version and MSI presence. Run before applying JavaScript rules."
    },
    async () => result(await detectFrontend(config.projectRoot))
  );

  server.registerTool(
    "review_file",
    {
      title: "Review File",
      description:
        "Run the built-in rules for one file: PHP, PHTML, XML (di/events/routes/webapi/acl/db_schema/layout/ui_component/system/crontab/queue/... parser-based), JS, requirejs-config, LESS/CSS, GraphQL schema, composer.json, Dockerfile/compose/CI/shell/nginx. Includes cross-file checks for that file (class/plugin resolution, conflicts, ACL refs).",
      inputSchema: {
        filePath: z.string().min(1).describe("Path relative to the Magento project root"),
        format: formatArg,
        projectChecks: z.boolean().default(true).describe("Also run cross-file checks for this file")
      }
    },
    async ({ filePath, format, projectChecks }) => {
      const absolute = resolveProjectPath(config, filePath);
      const relative = path.relative(config.projectRoot, absolute).split(path.sep).join("/");
      if (NEVER_READ.test(relative)) throw new Error("This file holds secrets and is never read by the review server.");
      if (!fileKind(relative)) throw new Error("Unsupported file type for review_file.");
      const stat = await fs.stat(absolute);
      if (!stat.isFile()) throw new Error("Requested path is not a file.");
      if (stat.size > config.maxFileBytes) throw new Error(`File exceeds configured size limit (${config.maxFileBytes} bytes).`);
      const r = await runReview(config, { paths: [relative], projectChecks });
      if (format === "json") return result({ filePath: relative, findings: r.findings, notes: [...r.notes, HEURISTIC_NOTE] });
      return markdown(renderEvidence(r, 500));
    }
  );

  server.registerTool(
    "review_path",
    {
      title: "Review Module / Directory / Project",
      description:
        "Scan a module (e.g. app/code/Vendor/Module), theme, directory or the whole project ('.' = app/code, app/design, config and infrastructure files) with all built-in rules and cross-file project checks. Optionally run external analyzers in the same call.",
      inputSchema: {
        paths: z.array(z.string().min(1)).default(["."]).describe("Paths relative to the project root"),
        runners: z.array(runnerEnum).optional().describe("Optional external analyzers to run as well"),
        maxFiles: z.number().int().positive().max(20000).default(3000),
        includeVendor: z.boolean().default(false).describe("Also scan vendor/ when a path includes it"),
        maxFindings: maxFindingsArg,
        format: formatArg
      }
    },
    async ({ paths, runners, maxFiles, includeVendor, maxFindings, format }) => {
      const r = await runReview(config, { paths, runners, maxFiles, includeVendor });
      return format === "json" ? result(jsonEvidence(r, maxFindings)) : markdown(renderEvidence(r, maxFindings));
    }
  );

  server.registerTool(
    "review_git_diff",
    {
      title: "Review Git Diff",
      description:
        "Review only what changed: working tree (default), staged changes, or against a base ref (e.g. origin/main...HEAD). Findings are limited to added/changed lines (and new files) unless onlyChangedLines=false.",
      inputSchema: {
        base: z.string().optional().describe("Base ref/range, e.g. origin/develop or origin/main...HEAD"),
        staged: z.boolean().default(false),
        includeUntracked: z.boolean().default(true).describe("Include untracked files (working-tree mode only)"),
        onlyChangedLines: z.boolean().default(true),
        paths: z.array(z.string()).default([]).describe("Limit to these paths"),
        runners: z.array(runnerEnum).optional(),
        maxFindings: maxFindingsArg,
        format: formatArg
      }
    },
    async ({ base, staged, includeUntracked, onlyChangedLines, paths, runners, maxFindings, format }) => {
      const r = await runReview(config, { paths, runners, diff: { base, staged, includeUntracked, onlyChangedLines } });
      return format === "json" ? result(jsonEvidence(r, maxFindings)) : markdown(renderEvidence(r, maxFindings));
    }
  );

  server.registerTool(
    "run_static_analysis",
    {
      title: "Run Static Analysis Tools",
      description:
        "Run installed external analyzers and normalise their output: phpcs (Magento2 coding standard), phpstan, phpmd, eslint, stylelint, composer-audit (vulnerable/abandoned packages), php-lint (php -l) and xmllint (validates Magento XML against the real XSDs from vendor/magento). Tools that are not installed are reported as not-installed.",
      inputSchema: {
        tools: z.array(runnerEnum).default(["phpcs", "phpstan", "phpmd", "eslint", "composer-audit", "php-lint", "xmllint"]),
        paths: z.array(z.string().min(1)).default(["."]),
        phpstanLevel: z.number().int().min(0).max(10).optional(),
        maxFindings: maxFindingsArg,
        format: formatArg
      }
    },
    async ({ tools, paths, phpstanLevel, maxFindings, format }) => {
      const r = await runReview(config, { paths, runners: tools, phpstanLevel, projectChecks: false });
      const onlyRunner = { ...r, findings: r.findings.filter(f => f.source && f.source !== "built-in") };
      return format === "json" ? result(jsonEvidence(onlyRunner, maxFindings)) : markdown(renderEvidence(onlyRunner, maxFindings));
    }
  );

  server.registerTool(
    "get_review_checklist",
    {
      title: "Get Review Checklist",
      description:
        "Return the 30-category Magento review checklist (PHP, architecture, DI, DB, models, controllers/APIs, logging, plugins/observers, cron/queues, GraphQL/REST, security, XML types, JS/RequireJS/Knockout, Hyvä/Alpine, LESS/CSS, PHTML, themes, schema, indexing/cache/performance, business logic/MSI/checkout, composer/infra/tests). Each check shows whether a built-in rule, an external tool or AI review covers it.",
      inputSchema: {
        category: z.string().optional().describe("C01–C30, the number or part of the title (e.g. 'security', 'di.xml', 'Hyvä')"),
        fileTypes: z.array(z.enum(FILE_TYPES)).optional().describe("Only categories that apply to these file types"),
        mode: z.enum(["automated", "tool", "ai"]).optional().describe("Only checks of this coverage mode")
      }
    },
    async ({ category, fileTypes, mode }) => markdown(renderChecklist({ category, fileKinds: fileTypes as FileKind[] | undefined, mode }))
  );

  server.registerTool(
    "list_review_rules",
    {
      title: "List Built-in Review Rules",
      description: "List every built-in rule (id, severity, file types, checklist items it covers).",
      inputSchema: { fileType: z.enum(FILE_TYPES).optional() }
    },
    async ({ fileType }) => markdown(renderRules(fileType as FileKind | undefined))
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

  // ---------- Resources ----------
  server.registerResource(
    "review-checklist",
    "magento-review://checklist",
    { title: "Magento review checklist (all 30 categories)", mimeType: "text/markdown" },
    async uri => ({ contents: [{ uri: uri.href, mimeType: "text/markdown", text: renderChecklist() }] })
  );
  server.registerResource(
    "review-checklist-category",
    new ResourceTemplate("magento-review://checklist/{category}", {
      list: async () => ({
        resources: CHECKLIST.map(c => ({ uri: `magento-review://checklist/${c.id}`, name: `${c.id} ${c.title}`, mimeType: "text/markdown" }))
      })
    }),
    { title: "Magento review checklist category", mimeType: "text/markdown" },
    async (uri, vars) => {
      const key = String(vars.category ?? "");
      const c = findCategory(key);
      return { contents: [{ uri: uri.href, mimeType: "text/markdown", text: renderChecklist({ category: c?.id ?? key }) }] };
    }
  );
  server.registerResource(
    "review-rules",
    "magento-review://rules",
    { title: "Built-in review rules", mimeType: "text/markdown" },
    async uri => ({ contents: [{ uri: uri.href, mimeType: "text/markdown", text: renderRules() }] })
  );

  // ---------- Prompt ----------
  server.registerPrompt(
    "magento_code_review",
    {
      title: "Magento Code Review (structured report)",
      description:
        "Full Magento 2 / Adobe Commerce review of a project, module, file or Git diff across all 30 checklist categories, answered in the standard four-section report format.",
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
