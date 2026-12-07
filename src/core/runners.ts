/**
 * Optional external analyzers, run only when installed in the project (or on
 * PATH): PHPCS (Magento2 standard), PHPStan, PHPMD, ESLint, Stylelint,
 * composer audit, php -l and xmllint XSD validation against Magento schemas.
 * Commands use execFile (no shell), a fixed allow-list, timeouts and output caps.
 */
import { execFile } from "node:child_process";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { exists } from "./project.js";
import { ruleMap, type FindingSeverity, type ReviewFinding } from "../analyzers/types.js";

export type RunnerName = "phpcs" | "phpstan" | "phpmd" | "eslint" | "stylelint" | "composer-audit" | "php-lint" | "xmllint";
export const RUNNERS: RunnerName[] = ["phpcs", "phpstan", "phpmd", "eslint", "stylelint", "composer-audit", "php-lint", "xmllint"];

export interface RunnerResult {
  tool: RunnerName;
  status: "ok" | "not-installed" | "failed" | "timeout" | "skipped";
  message: string;
  findings: ReviewFinding[];
}

const R = ruleMap([
  { id: "XML.XSD_INVALID", category: "xml", severity: "high", confidence: "high", title: "XML fails validation against its Magento XSD", explanation: "Magento rejects invalid configuration at runtime or during setup:upgrade / di:compile.", recommendation: "Fix the element/attribute reported by the schema.", kinds: ["xml"] },
  { id: "PHP.SYNTAX_ERROR", category: "code-quality", severity: "critical", confidence: "high", title: "PHP syntax error", explanation: "The file cannot be parsed; the store or compilation fails.", recommendation: "Fix the syntax error reported by php -l.", kinds: ["php", "phtml"] }
]);

const CONCURRENCY = Math.max(2, Math.min(8, os.cpus().length));

/** Run `fn` over `items` with at most `limit` in flight. */
export async function mapLimit<T>(items: T[], limit: number, fn: (item: T) => Promise<void>): Promise<void> {
  let next = 0;
  const worker = async () => {
    while (next < items.length) await fn(items[next++]);
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
}

const TIMEOUT = () => Number(process.env.MAGENTO_RUNNER_TIMEOUT_MS) || 180_000;

interface Exec {
  code: number | null;
  stdout: string;
  stderr: string;
  timedOut: boolean;
  missing: boolean;
}

function exec(cmd: string, args: string[], cwd: string, env?: NodeJS.ProcessEnv): Promise<Exec> {
  return new Promise(resolve => {
    execFile(cmd, args, { cwd, timeout: TIMEOUT(), maxBuffer: 64 * 1024 * 1024, env: { ...process.env, ...env } }, (error, stdout, stderr) => {
      const e = error as (NodeJS.ErrnoException & { killed?: boolean; code?: number | string }) | null;
      resolve({
        code: e ? (typeof e.code === "number" ? e.code : 1) : 0,
        stdout: String(stdout ?? ""),
        stderr: String(stderr ?? ""),
        timedOut: Boolean(e?.killed),
        missing: e?.code === "ENOENT"
      });
    });
  });
}

const binCache = new Map<string, Promise<string | null>>();

/** Locate a binary (project-relative path or PATH lookup); cached per process. */
function findBin(root: string, candidates: string[]): Promise<string | null> {
  const key = `${root}\0${candidates.join("|")}`;
  let p = binCache.get(key);
  if (!p) {
    p = lookupBin(root, candidates);
    binCache.set(key, p);
  }
  return p;
}

async function lookupBin(root: string, candidates: string[]): Promise<string | null> {
  for (const c of candidates) {
    if (c.includes("/")) {
      const abs = path.join(root, c);
      if (await exists(abs)) return abs;
    } else {
      for (const dir of (process.env.PATH ?? "").split(path.delimiter)) {
        if (dir && (await exists(path.join(dir, c)))) return path.join(dir, c);
      }
    }
  }
  return null;
}

const rel = (root: string, p: string) => path.relative(root, path.isAbsolute(p) ? p : path.join(root, p)).split(path.sep).join("/");

function finding(tool: string, file: string, line: number, severity: FindingSeverity, title: string, ruleId: string, category = "code-quality", recommendation = "Fix the reported issue."): ReviewFinding {
  return {
    ruleId: `${tool}:${ruleId}`,
    category,
    severity,
    confidence: "high",
    title,
    line: Math.max(1, line || 1),
    evidence: "",
    explanation: `Reported by ${tool}.`,
    recommendation,
    requiresManualVerification: false,
    file,
    source: tool
  };
}

async function runPhpcs(root: string, targets: string[]): Promise<RunnerResult> {
  const bin = await findBin(root, ["vendor/bin/phpcs", "phpcs"]);
  if (!bin) return { tool: "phpcs", status: "not-installed", message: "phpcs not found (composer require --dev magento/magento-coding-standard).", findings: [] };
  const hasMagento = (await exists(path.join(root, "vendor", "magento", "magento-coding-standard"))) || (await exec(bin, ["-i"], root)).stdout.includes("Magento2");
  const standard = hasMagento ? "Magento2" : "PSR12";
  const r = await exec(bin, [`--standard=${standard}`, "--report=json", "-q", "--extensions=php,phtml", ...targets], root);
  if (r.timedOut) return { tool: "phpcs", status: "timeout", message: "phpcs timed out.", findings: [] };
  try {
    const json = JSON.parse(r.stdout) as { files: Record<string, { messages: Array<{ message: string; source: string; severity: number; type: string; line: number }> }> };
    const findings: ReviewFinding[] = [];
    for (const [file, data] of Object.entries(json.files ?? {})) {
      for (const m of data.messages) {
        const sev: FindingSeverity = /Security/.test(m.source) ? "high" : m.type === "ERROR" ? (m.severity >= 8 ? "medium" : "low") : "low";
        findings.push(finding("phpcs", rel(root, file), m.line, sev, m.message, m.source, /Security/.test(m.source) ? "security" : "coding-standard"));
      }
    }
    return { tool: "phpcs", status: "ok", message: `phpcs (${standard}) reported ${findings.length} message(s).${hasMagento ? "" : " Magento2 standard not installed; used PSR12."}`, findings };
  } catch {
    return { tool: "phpcs", status: "failed", message: (r.stderr || r.stdout).slice(0, 500), findings: [] };
  }
}

async function runPhpstan(root: string, targets: string[], level?: number): Promise<RunnerResult> {
  const bin = await findBin(root, ["vendor/bin/phpstan", "phpstan"]);
  if (!bin) return { tool: "phpstan", status: "not-installed", message: "phpstan not found (composer require --dev phpstan/phpstan bitexpert/phpstan-magento).", findings: [] };
  const hasConfig = (await exists(path.join(root, "phpstan.neon"))) || (await exists(path.join(root, "phpstan.neon.dist")));
  const args = ["analyse", "--error-format=json", "--no-progress", "--no-interaction", "--memory-limit=2G"];
  if (level !== undefined || !hasConfig) args.push(`--level=${level ?? 5}`);
  const r = await exec(bin, [...args, ...targets], root);
  if (r.timedOut) return { tool: "phpstan", status: "timeout", message: "phpstan timed out.", findings: [] };
  try {
    const json = JSON.parse(r.stdout.slice(r.stdout.indexOf("{"))) as { files: Record<string, { messages: Array<{ message: string; line: number; identifier?: string }> }>; errors: string[] };
    const findings: ReviewFinding[] = [];
    for (const [file, data] of Object.entries(json.files ?? {})) {
      for (const m of data.messages) findings.push(finding("phpstan", rel(root, file), m.line, "medium", m.message, m.identifier ?? "error", "type-safety"));
    }
    return { tool: "phpstan", status: "ok", message: `phpstan reported ${findings.length} error(s)${json.errors?.length ? `; ${json.errors.length} general error(s)` : ""}.`, findings };
  } catch {
    return { tool: "phpstan", status: "failed", message: (r.stderr || r.stdout).slice(0, 500), findings: [] };
  }
}

async function runPhpmd(root: string, targets: string[]): Promise<RunnerResult> {
  const bin = await findBin(root, ["vendor/bin/phpmd", "phpmd"]);
  if (!bin) return { tool: "phpmd", status: "not-installed", message: "phpmd not found (composer require --dev phpmd/phpmd).", findings: [] };
  const magentoRuleset = path.join(root, "dev", "tests", "static", "testsuite", "Magento", "Test", "Php", "_files", "phpmd", "ruleset.xml");
  const ruleset = (await exists(magentoRuleset)) ? magentoRuleset : "cleancode,codesize,design,unusedcode";
  const r = await exec(bin, [targets.join(","), "json", ruleset, "--suffixes", "php"], root);
  if (r.timedOut) return { tool: "phpmd", status: "timeout", message: "phpmd timed out.", findings: [] };
  try {
    const json = JSON.parse(r.stdout) as { files: Array<{ file: string; violations: Array<{ beginLine: number; description: string; rule: string; priority: number; ruleSet: string }> }> };
    const findings: ReviewFinding[] = [];
    for (const f of json.files ?? []) {
      for (const v of f.violations) findings.push(finding("phpmd", rel(root, f.file), v.beginLine, v.priority <= 2 ? "medium" : "low", v.description, `${v.ruleSet}/${v.rule}`, "maintainability"));
    }
    return { tool: "phpmd", status: "ok", message: `phpmd reported ${findings.length} violation(s).`, findings };
  } catch {
    return { tool: "phpmd", status: "failed", message: (r.stderr || r.stdout).slice(0, 500), findings: [] };
  }
}

async function runEslint(root: string, targets: string[]): Promise<RunnerResult> {
  const bin = await findBin(root, ["node_modules/.bin/eslint", "eslint"]);
  if (!bin) return { tool: "eslint", status: "not-installed", message: "eslint not found (npm i -D eslint with Magento's .eslintrc).", findings: [] };
  const r = await exec(bin, ["-f", "json", "--no-error-on-unmatched-pattern", "--ext", ".js", ...targets], root);
  if (r.timedOut) return { tool: "eslint", status: "timeout", message: "eslint timed out.", findings: [] };
  try {
    const json = JSON.parse(r.stdout) as Array<{ filePath: string; messages: Array<{ line: number; message: string; ruleId: string | null; severity: number }> }>;
    const findings = json.flatMap(f => f.messages.map(m => finding("eslint", rel(root, f.filePath), m.line, m.severity === 2 ? "medium" : "low", m.message, m.ruleId ?? "parse", "javascript")));
    return { tool: "eslint", status: "ok", message: `eslint reported ${findings.length} message(s).`, findings };
  } catch {
    return { tool: "eslint", status: "failed", message: (r.stderr || r.stdout).slice(0, 500), findings: [] };
  }
}

async function runStylelint(root: string, targets: string[]): Promise<RunnerResult> {
  const bin = await findBin(root, ["node_modules/.bin/stylelint", "stylelint"]);
  if (!bin) return { tool: "stylelint", status: "not-installed", message: "stylelint not found.", findings: [] };
  const globs = targets.map(t => (/\.(less|css)$/.test(t) ? t : `${t.replace(/\/$/, "")}/**/*.{less,css}`));
  const r = await exec(bin, ["--formatter", "json", "--allow-empty-input", ...globs], root);
  if (r.timedOut) return { tool: "stylelint", status: "timeout", message: "stylelint timed out.", findings: [] };
  try {
    const json = JSON.parse(r.stdout || r.stderr) as Array<{ source: string; warnings: Array<{ line: number; text: string; rule: string; severity: string }> }>;
    const findings = json.flatMap(f => f.warnings.map(w => finding("stylelint", rel(root, f.source), w.line, w.severity === "error" ? "medium" : "low", w.text, w.rule, "css")));
    return { tool: "stylelint", status: "ok", message: `stylelint reported ${findings.length} warning(s).`, findings };
  } catch {
    return { tool: "stylelint", status: "failed", message: (r.stderr || r.stdout).slice(0, 500), findings: [] };
  }
}

async function runComposerAudit(root: string): Promise<RunnerResult> {
  // Prefer the global composer: vendor/bin/composer is often an old 1.x without `audit`.
  const bin = await findBin(root, ["composer", "vendor/bin/composer", "composer.phar"]);
  if (!bin) return { tool: "composer-audit", status: "not-installed", message: "composer not found on PATH.", findings: [] };
  if (!(await exists(path.join(root, "composer.lock")))) return { tool: "composer-audit", status: "skipped", message: "No composer.lock to audit.", findings: [] };
  const r = await exec(bin, ["audit", "--format=json", "--locked", "--no-interaction", "--no-plugins"], root);
  if (r.timedOut) return { tool: "composer-audit", status: "timeout", message: "composer audit timed out.", findings: [] };
  try {
    type Advisory = { title: string; cve?: string; severity?: string; affectedVersions: string; link?: string };
    const json = JSON.parse(r.stdout.slice(r.stdout.indexOf("{"))) as { advisories: Record<string, Advisory[] | Record<string, Advisory>>; abandoned?: Record<string, string | null> };
    const findings: ReviewFinding[] = [];
    for (const [pkg, list] of Object.entries(json.advisories ?? {})) {
      // Composer emits a list or, after filtering, an object keyed by index.
      for (const a of Array.isArray(list) ? list : Object.values(list)) {
        const sev: FindingSeverity = a.severity === "critical" ? "critical" : a.severity === "high" ? "high" : a.severity === "low" ? "low" : "medium";
        findings.push(finding("composer-audit", "composer.lock", 1, sev, `${pkg}: ${a.title}${a.cve ? ` (${a.cve})` : ""}`, a.cve ?? "advisory", "dependencies", `Upgrade ${pkg} outside ${a.affectedVersions}.`));
      }
    }
    for (const [pkg, repl] of Object.entries(json.abandoned ?? {})) {
      findings.push(finding("composer-audit", "composer.lock", 1, "medium", `${pkg} is abandoned${repl ? `; use ${repl}` : ""}`, "abandoned", "dependencies", repl ? `Replace with ${repl}.` : "Replace or fork the package."));
    }
    return { tool: "composer-audit", status: "ok", message: `composer audit: ${findings.length} advisory/abandoned package(s).`, findings };
  } catch {
    return { tool: "composer-audit", status: "failed", message: (r.stderr || r.stdout).slice(0, 500), findings: [] };
  }
}

async function runPhpLint(root: string, files: string[]): Promise<RunnerResult> {
  const bin = await findBin(root, ["php"]);
  if (!bin) return { tool: "php-lint", status: "not-installed", message: "php not found on PATH.", findings: [] };
  const findings: ReviewFinding[] = [];
  const list = files.filter(f => /\.(php|phtml)$/.test(f)).slice(0, 400);
  await mapLimit(list, CONCURRENCY, async f => {
    const r = await exec(bin, ["-l", "-d", "display_errors=1", f], root);
    if (r.code !== 0) {
      const m = /(Parse error|Fatal error):\s*(.*?) in .* on line (\d+)/.exec(r.stdout + r.stderr);
      findings.push({ ...finding("php-lint", rel(root, f), m ? Number(m[3]) : 1, "critical", m ? `PHP syntax error: ${m[2]}` : "PHP syntax error", "syntax", "code-quality", R["PHP.SYNTAX_ERROR"].recommendation), ruleId: "PHP.SYNTAX_ERROR" });
    }
  });
  return { tool: "php-lint", status: "ok", message: `php -l checked ${list.length} file(s); ${findings.length} with syntax errors.`, findings };
}

// ---------- xmllint + Magento XSD catalog ----------

async function walkXsd(dir: string, out: string[], depth = 0) {
  if (depth > 8) return;
  let entries;
  try {
    entries = await fs.readdir(dir, { withFileTypes: true });
  } catch {
    return;
  }
  for (const e of entries) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) {
      if (!/^(Test|tests?|node_modules)$/.test(e.name)) await walkXsd(p, out, depth + 1);
    } else if (e.name.endsWith(".xsd")) out.push(p);
  }
}

let catalogCache: { root: string; file: string; mapFile: string; urns: Map<string, string> } | null = null;

/** Map Magento URNs to XSD files and write an XML catalog for xmllint. */
export async function buildXsdCatalog(root: string): Promise<{ file: string; mapFile: string; urns: Map<string, string> } | null> {
  if (catalogCache && catalogCache.root === root) return catalogCache;
  const urns = new Map<string, string>();
  const frameworkRoots: Array<[string, string]> = [];
  const vendorMagento = path.join(root, "vendor", "magento");
  try {
    for (const e of await fs.readdir(vendorMagento, { withFileTypes: true })) {
      if (e.isDirectory() && /^framework(-[\w-]+)?$/.test(e.name)) frameworkRoots.push([e.name, path.join(vendorMagento, e.name)]);
    }
  } catch {
    /* no vendor */
  }
  const lib = path.join(root, "lib", "internal", "Magento");
  if (await exists(path.join(lib, "Framework"))) {
    frameworkRoots.push(["framework", path.join(lib, "Framework")]);
    try {
      for (const e of await fs.readdir(lib, { withFileTypes: true })) {
        if (e.isDirectory() && /^Framework\w+$/.test(e.name)) frameworkRoots.push([`framework-${e.name.slice(9).replace(/([a-z])([A-Z])/g, "$1-$2").toLowerCase()}`, path.join(lib, e.name)]);
      }
    } catch {
      /* ignore */
    }
  }
  for (const [urnName, dir] of frameworkRoots) {
    const files: string[] = [];
    await walkXsd(dir, files);
    for (const f of files) urns.set(`urn:magento:${urnName}:${path.relative(dir, f).split(path.sep).join("/")}`, f);
  }
  // Modules: registration.php in app/code and vendor/*/*
  const moduleDirs: string[] = [];
  for (const base of [path.join(root, "app", "code"), path.join(root, "vendor")]) {
    try {
      for (const v of await fs.readdir(base, { withFileTypes: true })) {
        if (!v.isDirectory()) continue;
        try {
          for (const m of await fs.readdir(path.join(base, v.name), { withFileTypes: true })) if (m.isDirectory()) moduleDirs.push(path.join(base, v.name, m.name));
        } catch {
          /* ignore */
        }
      }
    } catch {
      /* ignore */
    }
  }
  for (const dir of moduleDirs) {
    let reg: string;
    try {
      reg = await fs.readFile(path.join(dir, "registration.php"), "utf8");
    } catch {
      continue;
    }
    const name = /ComponentRegistrar::MODULE\s*,\s*['"]([A-Za-z0-9]+_[A-Za-z0-9]+)['"]/.exec(reg)?.[1];
    if (!name) continue;
    const files: string[] = [];
    await walkXsd(path.join(dir, "etc"), files);
    for (const f of files) urns.set(`urn:magento:module:${name}:${path.relative(dir, f).split(path.sep).join("/")}`, f);
  }
  if (urns.size === 0) return null;
  const xml = [
    '<?xml version="1.0"?>',
    '<catalog xmlns="urn:oasis:names:tc:entity:xmlns:xml:catalog">',
    ...[...urns.entries()].flatMap(([urn, file]) => {
      const uri = "file://" + file.split(path.sep).join("/").replace(/&/g, "&amp;").replace(/"/g, "&quot;");
      return [`  <uri name="${urn}" uri="${uri}"/>`, `  <system systemId="${urn}" uri="${uri}"/>`];
    }),
    "</catalog>"
  ].join("\n");
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "m2-review-xsd-"));
  const file = path.join(dir, "catalog.xml");
  await fs.writeFile(file, xml, "utf8");
  const mapFile = path.join(dir, "urns.json");
  await fs.writeFile(mapFile, JSON.stringify(Object.fromEntries(urns)), "utf8");
  catalogCache = { root, file, mapFile, urns };
  return catalogCache;
}

/** Validates XML files against XSDs with PHP's libxml (DOMDocument::schemaValidate), resolving urn:magento:* through a JSON map. */
const PHP_XSD_VALIDATOR = `
$map = json_decode(file_get_contents($argv[1]), true);
libxml_set_external_entity_loader(function ($public, $system, $ctx) use ($map) {
  if (is_string($system) && isset($map[$system])) return $map[$system];
  return $system;
});
libxml_use_internal_errors(true);
$out = [];
foreach (json_decode(file_get_contents($argv[2]), true) as $job) {
  libxml_clear_errors();
  $doc = new DOMDocument();
  $errors = [];
  if (!@$doc->load($job[0], LIBXML_NONET)) {
    foreach (libxml_get_errors() as $e) $errors[] = [$e->line, 'parser error: ' . trim($e->message)];
  } elseif (!@$doc->schemaValidate($job[1])) {
    foreach (libxml_get_errors() as $e) $errors[] = [$e->line, trim($e->message)];
  }
  $out[] = [$job[0], $errors];
}
echo json_encode($out);
`;

async function hasPhpDom(bin: string, root: string): Promise<boolean> {
  const r = await exec(bin, ["-r", "echo class_exists('DOMDocument') ? 'yes' : 'no';"], root);
  return r.stdout.trim() === "yes";
}

async function runXmllint(root: string, files: string[]): Promise<RunnerResult> {
  const xmllint = await findBin(root, ["xmllint"]);
  const php = xmllint ? null : await findBin(root, ["php"]);
  if (!xmllint && !(php && (await hasPhpDom(php, root)))) return { tool: "xmllint", status: "not-installed", message: "Neither xmllint (libxml2-utils) nor PHP with ext-dom found; XSD validation did not run.", findings: [] };
  const catalog = await buildXsdCatalog(root);
  if (!catalog) return { tool: "xmllint", status: "skipped", message: "Magento XSD files not found (vendor/magento or lib/internal missing); only built-in structural XML checks ran.", findings: [] };
  const findings: ReviewFinding[] = [];
  let unresolved = 0;
  const jobs: Array<[string, string]> = [];
  for (const f of files.filter(x => x.endsWith(".xml")).slice(0, 500)) {
    let src: string;
    try {
      src = await fs.readFile(path.join(root, f), "utf8");
    } catch {
      continue;
    }
    const urn = /xsi:noNamespaceSchemaLocation\s*=\s*["']([^"']+)["']/.exec(src)?.[1];
    if (!urn) continue;
    const xsd = catalog.urns.get(urn.trim());
    if (!xsd) {
      unresolved++;
      continue;
    }
    jobs.push([f, xsd]);
  }
  const push = (f: string, line: number, msg: string) =>
    findings.push({ ...finding("xmllint", f, line, "high", `XSD: ${msg}`, "xsd", "xml", R["XML.XSD_INVALID"].recommendation), ruleId: "XML.XSD_INVALID" });
  if (xmllint) {
    await mapLimit(jobs, CONCURRENCY, async ([f, xsd]) => {
      const r = await exec(xmllint, ["--noout", "--nonet", "--catalogs", "--schema", xsd, f], root, { XML_CATALOG_FILES: catalog.file });
      if (r.code === 0) return;
      for (const line of r.stderr.split("\n")) {
        const m = /^(.*?):(\d+):\s*(?:element [^:]+:\s*)?(?:Schemas validity error|parser error)\s*:\s*(.*)$/.exec(line);
        if (m) push(f, Number(m[2]), m[3].trim());
      }
    });
  } else if (jobs.length) {
    // One PHP process validates every file (libxml, same engine as xmllint).
    const jobsFile = path.join(path.dirname(catalog.file), `jobs-${process.pid}-${Date.now()}.json`);
    await fs.writeFile(jobsFile, JSON.stringify(jobs.map(([f, xsd]) => [path.join(root, f), xsd])), "utf8");
    try {
      const r = await exec(php!, ["-d", "display_errors=stderr", "-r", PHP_XSD_VALIDATOR, catalog.mapFile, jobsFile], root);
      if (r.timedOut) return { tool: "xmllint", status: "timeout", message: "XSD validation (php ext-dom) timed out.", findings: [] };
      let out: Array<[string, Array<[number, string]>]>;
      try {
        out = JSON.parse(r.stdout);
      } catch {
        return { tool: "xmllint", status: "failed", message: (r.stderr || r.stdout).slice(0, 500), findings: [] };
      }
      for (const [abs, errors] of out) for (const [line, msg] of errors) push(rel(root, abs), line, msg);
    } finally {
      await fs.rm(jobsFile, { force: true });
    }
  }
  const engine = xmllint ? "xmllint" : "PHP ext-dom (libxml; xmllint not installed)";
  return { tool: "xmllint", status: "ok", message: `${engine} validated ${jobs.length} XML file(s) against Magento XSDs${unresolved ? `; ${unresolved} schema URN(s) not found locally` : ""}.`, findings };
}

export async function runRunner(tool: RunnerName, root: string, targets: string[], files: string[], opts: { phpstanLevel?: number } = {}): Promise<RunnerResult> {
  try {
    switch (tool) {
      case "phpcs":
        return await runPhpcs(root, targets);
      case "phpstan":
        return await runPhpstan(root, targets, opts.phpstanLevel);
      case "phpmd":
        return await runPhpmd(root, targets);
      case "eslint":
        return await runEslint(root, targets);
      case "stylelint":
        return await runStylelint(root, targets);
      case "composer-audit":
        return await runComposerAudit(root);
      case "php-lint":
        return await runPhpLint(root, files);
      case "xmllint":
        return await runXmllint(root, files);
    }
  } catch (e) {
    return { tool, status: "failed", message: String((e as Error).message ?? e).slice(0, 300), findings: [] };
  }
}
