/**
 * Composer, module registration and infrastructure files: composer.json/lock,
 * registration.php, .gitignore, Dockerfile, docker-compose, GitHub workflows,
 * shell scripts, nginx/.htaccess and app/etc/config.php (env.php is never read).
 */
import crypto from "node:crypto";
import { lineIndex, lineOf } from "./source.js";
import { runPatternRules, texts, type PatternRule } from "./rule-engine.js";
import { defineRules, makeFinding, ruleMap, type FileContext, type ReviewFinding } from "./types.js";

const R = ruleMap([
  { id: "COMPOSER.INVALID_JSON", category: "composer", severity: "high", confidence: "high", title: "composer.json is not valid JSON", explanation: "Composer and Magento cannot read the package.", recommendation: "Fix the JSON syntax (run `composer validate`).", kinds: ["composer"] },
  { id: "COMPOSER.MODULE_AUTOLOAD", category: "composer", severity: "medium", confidence: "high", title: "Module composer.json missing PSR-4 autoload or registration.php in autoload.files", explanation: "Installed via Composer, the module won't register or autoload.", recommendation: "Add \"autoload\": {\"files\": [\"registration.php\"], \"psr-4\": {\"Vendor\\\\Module\\\\\": \"\"}}.", kinds: ["composer"] },
  { id: "COMPOSER.MODULE_TYPE", category: "composer", severity: "low", confidence: "high", title: "Module composer.json without type magento2-module", explanation: "The Magento installer relies on the package type.", recommendation: "Set \"type\": \"magento2-module\" (or magento2-theme / magento2-library).", kinds: ["composer"] },
  { id: "COMPOSER.LOOSE_CONSTRAINT", category: "composer", severity: "medium", confidence: "high", title: "Unbounded or dev version constraint", explanation: "\"*\", \">=\" or dev-branch constraints pull untested major versions into production.", recommendation: "Use caret/tilde constraints (e.g. ^2.4) and tagged releases.", kinds: ["composer"] },
  { id: "COMPOSER.STABILITY", category: "composer", severity: "medium", confidence: "high", title: "minimum-stability lower than stable without prefer-stable", explanation: "Composer may install dev/alpha packages.", recommendation: "Set \"prefer-stable\": true or keep minimum-stability stable.", kinds: ["composer"] },
  { id: "COMPOSER.PHP_CONSTRAINT", category: "composer", severity: "low", confidence: "high", title: "No PHP version constraint", explanation: "The package can be installed on unsupported PHP versions.", recommendation: "Declare \"php\": \"~8.2.0||~8.3.0\" (matching your Magento version).", kinds: ["composer"] },
  { id: "COMPOSER.INSECURE_REPO", category: "security", severity: "high", confidence: "high", title: "Insecure Composer repository / secure-http disabled", explanation: "Packages can be tampered with in transit.", recommendation: "Use https repositories and keep config.secure-http enabled.", kinds: ["composer"] },
  { id: "COMPOSER.LOCK_MISSING", category: "composer", severity: "medium", confidence: "high", title: "composer.lock missing for the project", explanation: "Builds are not reproducible; each deploy may resolve different versions.", recommendation: "Commit composer.lock and deploy with composer install.", kinds: ["composer"] },
  { id: "COMPOSER.LOCK_STALE", category: "composer", severity: "medium", confidence: "medium", title: "composer.lock content-hash does not match composer.json", explanation: "The lock file is out of date; installs may not reflect composer.json.", recommendation: "Run `composer update --lock` (or the intended update) and commit the lock file.", manual: true, kinds: ["composer"] },
  { id: "COMPOSER.MAGENTO_DEPENDENCY", category: "composer", severity: "low", confidence: "medium", title: "Module does not declare its Magento dependencies", explanation: "Undeclared dependencies break installation order and upgrades.", recommendation: "Require magento/framework and each magento/module-* the code uses.", kinds: ["composer"] },
  { id: "INFRA.GITIGNORE_ENV", category: "security", severity: "high", confidence: "high", title: ".gitignore does not exclude app/etc/env.php", explanation: "env.php contains DB credentials and the crypt key.", recommendation: "Add /app/etc/env.php (and auth.json) to .gitignore.", kinds: ["gitignore"] },
  { id: "INFRA.GITIGNORE_GENERATED", category: "devops", severity: "low", confidence: "high", title: ".gitignore missing generated/build directories", explanation: "Committing generated/, pub/static, var/ or vendor/ bloats the repo and causes deploy conflicts.", recommendation: "Ignore /generated, /pub/static, /var, /vendor (unless intentionally committed).", kinds: ["gitignore"] },
  { id: "INFRA.CONFIG_SECURITY_MODULE_DISABLED", category: "security", severity: "high", confidence: "high", title: "Security module disabled in app/etc/config.php", explanation: "Disabling 2FA, CSP, reCAPTCHA or Admin security modules weakens production security.", recommendation: "Re-enable the module in production (disable only on local/dev via env-specific config).", manual: true, kinds: ["other"] },
  { id: "INFRA.SECRET_IN_FILE", category: "security", severity: "critical", confidence: "medium", title: "Secret or credential committed in configuration/script", explanation: "Secrets in the repository leak through VCS history, CI logs and backups.", recommendation: "Move secrets to environment variables / a secret manager and rotate the leaked value.", manual: true, kinds: ["dockerfile", "compose", "workflow", "shell", "nginx", "other"] }
]);

const infraRules: PatternRule[] = defineRules<PatternRule>([
  { id: "DOCKER.LATEST_TAG", category: "devops", severity: "medium", confidence: "high", title: "Base image not pinned (latest/no tag)", pattern: /^\s*FROM\s+(?!scratch)[^\s:@]+(:latest)?(\s+AS\s+\w+)?\s*$/i, explanation: "Unpinned images change under you and break reproducibility.", recommendation: "Pin to a specific version tag or digest.", kinds: ["dockerfile"], on: "raw" },
  { id: "DOCKER.ROOT_USER", category: "security", severity: "medium", confidence: "medium", title: "Container runs as root (no USER instruction)", pattern: /^\s*FROM\b/i, once: true, when: (_c, t) => !/^\s*USER\s+(?!root\b)/im.test(t.raw), explanation: "A compromised PHP process gets root inside the container.", recommendation: "Add a non-root USER (e.g. www-data) after installing packages.", kinds: ["dockerfile"], on: "raw" },
  { id: "DOCKER.SECRET_ENV", category: "security", severity: "high", confidence: "medium", title: "Secret passed via ENV/ARG in Dockerfile", pattern: /^\s*(ENV|ARG)\s+\w*(PASSWORD|SECRET|TOKEN|API_KEY|PRIVATE_KEY)\w*[\s=]+\S+/i, explanation: "ENV/ARG values are stored in image layers and visible with docker history.", recommendation: "Use build secrets (--secret) or runtime environment injection.", kinds: ["dockerfile"], on: "raw" },
  { id: "DOCKER.ADD_REMOTE", category: "security", severity: "low", confidence: "high", title: "ADD with a remote URL", pattern: /^\s*ADD\s+https?:\/\//i, explanation: "ADD downloads without checksum verification.", recommendation: "Use curl with checksum verification in RUN, or COPY local files.", kinds: ["dockerfile"], on: "raw" },
  { id: "INFRA.WORLD_WRITABLE", category: "security", severity: "high", confidence: "high", title: "chmod 777 / world-writable permissions", pattern: /chmod\s+(-R\s+)?0?777\b|chmod\s+(-R\s+)?a\+w|chmod\s+(-R\s+)?o\+w/, explanation: "World-writable code directories allow code injection.", recommendation: "Follow Magento's recommended ownership (owner/group, 755/644, writable var/generated/pub/static only).", kinds: ["dockerfile", "shell", "workflow"], on: "raw" },
  { id: "INFRA.CURL_PIPE_SHELL", category: "security", severity: "high", confidence: "high", title: "Remote script piped into a shell", pattern: /(curl|wget)\b[^|\n]*\|\s*(sudo\s+)?(ba|z)?sh\b/, explanation: "Executes unverified remote code during build/deploy.", recommendation: "Download, verify a checksum/signature, then execute.", kinds: ["dockerfile", "shell", "workflow"], on: "raw" },
  { id: "SHELL.NO_ERREXIT", category: "devops", severity: "low", confidence: "medium", title: "Shell script without `set -e` (errors ignored)", pattern: /^#!/, once: true, when: (_c, t) => !/^\s*set\s+-[a-z]*e/m.test(t.raw), explanation: "Deployment scripts keep running after a failed step and leave the site half-deployed.", recommendation: "Add `set -euo pipefail` at the top.", kinds: ["shell"], on: "raw" },
  { id: "SHELL.UNSAFE_RM", category: "devops", severity: "medium", confidence: "medium", title: "rm -rf with an unquoted/unchecked variable", pattern: /rm\s+-[a-z]*r[a-z]*f?\s+\$\{?\w+\}?(\/|\s|$)/, explanation: "An empty variable turns this into rm -rf / or wipes the wrong directory.", recommendation: "Quote variables and guard with ${VAR:?}.", kinds: ["shell", "workflow", "dockerfile"], on: "raw" },
  { id: "DEPLOY.DEVELOPER_MODE", category: "devops", severity: "high", confidence: "medium", title: "Deployment switches to developer/default mode", pattern: /deploy:mode:set\s+(developer|default)|MAGE_MODE\s*[:=]\s*['"]?(developer|default)/, explanation: "Developer/default mode exposes errors and is slow in production.", recommendation: "Use production mode with setup:di:compile and static-content:deploy in the build.", manual: true, kinds: ["shell", "workflow", "dockerfile", "compose"], on: "raw" },
  { id: "DEPLOY.MISSING_BUILD_STEPS", category: "devops", severity: "medium", confidence: "low", title: "Deploy script runs setup:upgrade without di:compile/static-content:deploy", pattern: /setup:upgrade/, once: true, when: (_c, t) => !/setup:di:compile/.test(t.raw) || !/setup:static-content:deploy/.test(t.raw), explanation: "Production needs compiled DI and deployed static content; skipping them causes slow first requests or broken assets.", recommendation: "Run setup:di:compile and setup:static-content:deploy (or use keep-generated / SCD on build).", manual: true, kinds: ["shell", "workflow"], on: "raw" },
  { id: "COMPOSE.PRIVILEGED", category: "security", severity: "high", confidence: "high", title: "Privileged container in docker-compose", pattern: /privileged\s*:\s*true/, explanation: "Privileged containers can escape to the host.", recommendation: "Remove privileged; grant specific capabilities only.", kinds: ["compose"], on: "raw" },
  { id: "COMPOSE.EXPOSED_DB", category: "security", severity: "low", confidence: "medium", title: "Database/cache port published to the host", pattern: /-\s*["']?(0\.0\.0\.0:)?(3306|5432|6379|9200|5672|11211|15672):/, explanation: "Published DB/cache ports are reachable from the network if the host is exposed.", recommendation: "Bind to 127.0.0.1 or keep the service on the internal network only.", kinds: ["compose"], on: "raw" },
  { id: "COMPOSE.PLAIN_PASSWORD", category: "security", severity: "medium", confidence: "medium", title: "Plain-text password in docker-compose", pattern: /(PASSWORD|SECRET|TOKEN)\w*\s*[:=]\s*['"]?(?!\$\{)[^\s'"$]{4,}/i, explanation: "Credentials in compose files end up in VCS.", recommendation: "Use an .env file excluded from VCS or Docker secrets.", manual: true, kinds: ["compose"], on: "raw" },
  { id: "GHA.PULL_REQUEST_TARGET", category: "security", severity: "high", confidence: "medium", title: "pull_request_target workflow (untrusted code with secrets)", pattern: /pull_request_target/, explanation: "Checking out PR code under pull_request_target runs untrusted code with repository secrets.", recommendation: "Use pull_request, or never check out/execute the PR head in pull_request_target jobs.", manual: true, kinds: ["workflow"], on: "raw" },
  { id: "GHA.SCRIPT_INJECTION", category: "security", severity: "high", confidence: "high", title: "Untrusted GitHub context interpolated into run:", pattern: /\$\{\{\s*github\.(event\.(issue|pull_request|comment|review|head_commit)\.(title|body|message)|head_ref|event\.pull_request\.head\.ref)/, explanation: "Attacker-controlled titles/branch names become shell commands.", recommendation: "Pass the value through an env: variable and quote it.", kinds: ["workflow"], on: "raw" },
  { id: "GHA.UNPINNED_ACTION", category: "security", severity: "medium", confidence: "high", title: "Third-party action pinned to a branch", pattern: /uses\s*:\s*(?!actions\/|\.\/)[\w.-]+\/[\w./-]+@(main|master|dev|latest)\b/, explanation: "A compromised upstream branch runs in your pipeline with secrets.", recommendation: "Pin third-party actions to a full commit SHA.", kinds: ["workflow"], on: "raw" },
  { id: "GHA.SECRET_ECHO", category: "security", severity: "high", confidence: "medium", title: "Secret echoed in a workflow step", pattern: /(echo|printf|cat)\b[^\n]*\$\{\{\s*secrets\./, explanation: "Secrets printed to logs can leak (masking is not guaranteed for transformed values).", recommendation: "Never print secrets; pass them via env to the tool that needs them.", kinds: ["workflow"], on: "raw" },
  { id: "NGINX.AUTOINDEX", category: "security", severity: "medium", confidence: "high", title: "Directory listing enabled", pattern: /autoindex\s+on|Options\s+[^#\n]*\+Indexes/i, explanation: "Directory listings expose files and backups.", recommendation: "Disable autoindex / Indexes.", kinds: ["nginx", "htaccess"], on: "raw" },
  { id: "NGINX.SECURITY_HEADERS", category: "security", severity: "low", confidence: "medium", title: "Security headers not configured", pattern: /server\s*\{|<IfModule|RewriteEngine/, once: true, when: (_c, t) => !/X-Frame-Options|Content-Security-Policy|X-Content-Type-Options|Strict-Transport-Security/i.test(t.raw), explanation: "Missing X-Frame-Options/X-Content-Type-Options/HSTS weaken clickjacking and MIME protections.", recommendation: "Add the security headers (Magento also sends some; confirm at the edge/CDN).", manual: true, kinds: ["nginx", "htaccess"], on: "raw" },
  { id: "NGINX.SERVER_TOKENS", category: "security", severity: "low", confidence: "high", title: "server_tokens not disabled", pattern: /server\s*\{/, once: true, when: (_c, t) => !/server_tokens\s+off/.test(t.raw), explanation: "Version banners help attackers target known CVEs.", recommendation: "Set server_tokens off;", kinds: ["nginx"], on: "raw" },
  { id: "NGINX.SENSITIVE_PATHS", category: "security", severity: "medium", confidence: "low", title: "No rule denying access to sensitive paths (.git, .env, app/etc, var)", pattern: /server\s*\{/, once: true, when: (_c, t) => !/location\s+~\*?\s*[^\n]*(\\\.(git|env|ht)|\/\\\.|app\/etc|\(\?:\\\.)/.test(t.raw) && !/deny\s+all/.test(t.raw), explanation: "Exposed .git/.env/var directories leak source and credentials.", recommendation: "Use Magento's nginx.conf.sample rules that deny dot-files, app/, var/ and setup/.", manual: true, kinds: ["nginx"], on: "raw" }
]);

const SECRET_LINE = /((pass(word|wd)?|secret|api[_-]?key|access[_-]?key|token|private[_-]?key)\w*\s*[:=]\s*['"]?(?!\$|\{\{|<|\*{3}|changeme|example|your[_-])[^\s'"$]{8,})|AKIA[0-9A-Z]{16}|-----BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY-----|ghp_[0-9A-Za-z]{30,}/i;

/** Composer content-hash as computed by Composer\Package\Locker::getContentHash(). */
export function composerContentHash(json: Record<string, unknown>): string {
  const keys = ["name", "version", "require", "require-dev", "conflict", "replace", "provide", "minimum-stability", "prefer-stable", "repositories", "extra"];
  const relevant: Record<string, unknown> = {};
  for (const k of keys) if (k in json) relevant[k] = json[k];
  const config = json.config as Record<string, unknown> | undefined;
  if (config && "platform" in config) relevant.config = { platform: config.platform };
  const sorted = Object.keys(relevant).sort();
  const phpify = (v: unknown): unknown => {
    if (v && typeof v === "object" && !Array.isArray(v)) {
      const entries = Object.entries(v as Record<string, unknown>);
      if (entries.length === 0) return [];
      return Object.fromEntries(entries.map(([k, x]) => [k, phpify(x)]));
    }
    if (Array.isArray(v)) return v.map(phpify);
    return v;
  };
  const obj: Record<string, unknown> = {};
  for (const k of sorted) obj[k] = phpify(relevant[k]);
  const encoded = JSON.stringify(obj)
    .replace(/\//g, "\\/")
    .replace(/[\u007f-\uffff]/g, c => "\\u" + c.charCodeAt(0).toString(16).padStart(4, "0"));
  return crypto.createHash("md5").update(encoded).digest("hex");
}

export interface ComposerContext {
  isRoot: boolean;
  lock?: string | null;
}

export function analyzeComposer(source: string, ctx: FileContext, extra: ComposerContext): ReviewFinding[] {
  const out: ReviewFinding[] = [];
  const starts = lineIndex(source);
  const lines = source.split(/\r?\n/);
  const lineFor = (needle: string) => {
    const i = source.indexOf(needle);
    return i >= 0 ? lineOf(starts, i) : 1;
  };
  let json: Record<string, unknown>;
  try {
    json = JSON.parse(source);
  } catch (e) {
    const pos = /position (\d+)/.exec(String(e));
    const line = pos ? lineOf(starts, Number(pos[1])) : 1;
    return [makeFinding(R["COMPOSER.INVALID_JSON"], line, lines[line - 1] ?? "")];
  }
  const require = (json.require ?? {}) as Record<string, string>;
  const requireDev = (json["require-dev"] ?? {}) as Record<string, string>;
  const type = String(json.type ?? "");

  for (const [pkg, c] of Object.entries({ ...require, ...requireDev })) {
    if (typeof c !== "string") continue;
    if (/^\*$|^>=?\s*[\d.]+\s*$|^dev-/.test(c.trim()) && pkg !== "php" && !/^ext-/.test(pkg)) {
      const l = lineFor(`"${pkg}"`);
      out.push(makeFinding(R["COMPOSER.LOOSE_CONSTRAINT"], l, lines[l - 1] ?? "", { title: `Unbounded or dev constraint "${c}" for ${pkg}` }));
    }
  }
  const stability = String(json["minimum-stability"] ?? "stable");
  if (stability !== "stable" && json["prefer-stable"] !== true) {
    const l = lineFor('"minimum-stability"');
    out.push(makeFinding(R["COMPOSER.STABILITY"], l, lines[l - 1] ?? ""));
  }
  const repos = JSON.stringify(json.repositories ?? "");
  const cfg = (json.config ?? {}) as Record<string, unknown>;
  if (/"url"\s*:\s*"http:\/\//.test(repos) || cfg["secure-http"] === false) {
    const l = lineFor(cfg["secure-http"] === false ? '"secure-http"' : "http://");
    out.push(makeFinding(R["COMPOSER.INSECURE_REPO"], l, lines[l - 1] ?? ""));
  }

  if (extra.isRoot) {
    if (!require.php && !(cfg.platform as Record<string, unknown> | undefined)?.php) out.push(makeFinding(R["COMPOSER.PHP_CONSTRAINT"], lineFor('"require"'), lines[lineFor('"require"') - 1] ?? ""));
    if (extra.lock === null) out.push(makeFinding(R["COMPOSER.LOCK_MISSING"], 1, lines[0] ?? ""));
    else if (extra.lock) {
      try {
        const lock = JSON.parse(extra.lock) as { "content-hash"?: string };
        if (lock["content-hash"] && lock["content-hash"] !== composerContentHash(json)) out.push(makeFinding(R["COMPOSER.LOCK_STALE"], 1, lines[0] ?? ""));
      } catch {
        /* ignore unreadable lock */
      }
    }
  } else if (/magento2-module/.test(type) || /\/(app\/code\/[^/]+\/[^/]+)\/composer\.json$/.test("/" + ctx.path) || ctx.path === "composer.json") {
    const autoload = (json.autoload ?? {}) as Record<string, unknown>;
    const files = (autoload.files ?? []) as string[];
    if (!autoload["psr-4"] || !files.some(f => /registration\.php$/.test(f))) {
      const l = json.autoload ? lineFor('"autoload"') : 1;
      out.push(makeFinding(R["COMPOSER.MODULE_AUTOLOAD"], l, lines[l - 1] ?? ""));
    }
    if (!/^magento2-(module|theme|library|language|component)$/.test(type)) out.push(makeFinding(R["COMPOSER.MODULE_TYPE"], json.type ? lineFor('"type"') : 1, lines[0] ?? ""));
    if (!Object.keys(require).some(p => p.startsWith("magento/"))) out.push(makeFinding(R["COMPOSER.MAGENTO_DEPENDENCY"], lineFor('"require"'), lines[lineFor('"require"') - 1] ?? ""));
    if (!require.php) out.push(makeFinding(R["COMPOSER.PHP_CONSTRAINT"], lineFor('"require"'), lines[lineFor('"require"') - 1] ?? ""));
  }
  return out;
}

export function analyzeInfra(source: string, ctx: FileContext): ReviewFinding[] {
  const out: ReviewFinding[] = [];
  const lines = source.split(/\r?\n/);

  if (ctx.kind === "gitignore") {
    const content = lines.map(l => l.trim());
    const has = (re: RegExp) => content.some(l => re.test(l));
    if (!has(/^\/?app\/etc\/env\.php$|^\/?app\/etc\/\*?$|^env\.php$/)) out.push(makeFinding(R["INFRA.GITIGNORE_ENV"], 1, lines[0] ?? ""));
    const missing = ["generated", "pub/static", "var", "vendor"].filter(d => !has(new RegExp(`^/?${d.replace("/", "\\/")}(/\\*?|/)?$`)));
    if (missing.length) out.push(makeFinding(R["INFRA.GITIGNORE_GENERATED"], 1, lines[0] ?? "", { title: `.gitignore does not ignore: ${missing.join(", ")}` }));
    return out;
  }

  if (/(^|\/)app\/etc\/config\.php$/.test(ctx.path)) {
    const re = /['"](Magento_(TwoFactorAuth|Csp|ReCaptcha\w*|AdminAdobeIms|Securitytxt|LoginAsCustomerLog|SecurityPackage)|Magento_Security)['"]\s*=>\s*0/g;
    let m: RegExpExecArray | null;
    const starts = lineIndex(source);
    while ((m = re.exec(source))) {
      const line = lineOf(starts, m.index);
      out.push(makeFinding(R["INFRA.CONFIG_SECURITY_MODULE_DISABLED"], line, lines[line - 1] ?? "", { title: `${m[1]} is disabled in app/etc/config.php` }));
    }
    return out;
  }

  const t = texts(source, { code: source, bare: source });
  out.push(...runPatternRules(infraRules, t, ctx));
  if (ctx.kind !== "other" || /\.(ya?ml|conf|sh|env\.\w+|ini|neon)$/.test(ctx.path)) {
    lines.forEach((l, i) => {
      if (SECRET_LINE.test(l) && !/secrets\.|\$\{\{|getenv|process\.env|\$\{?[A-Z_]+\}?\s*$/.test(l)) out.push(makeFinding(R["INFRA.SECRET_IN_FILE"], i + 1, l.replace(/([:=]\s*['"]?)[^\s'"]{4}[^\s'"]*/, "$1****")));
    });
  }
  return out;
}
