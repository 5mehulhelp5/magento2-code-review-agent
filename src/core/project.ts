import fs from "node:fs/promises";
import path from "node:path";
import type { AppConfig } from "./config.js";

export function resolveProjectPath(config: AppConfig, requestedPath = "."): string {
  const root = path.resolve(config.projectRoot);
  const target = path.resolve(root, requestedPath);
  if (target !== root && !target.startsWith(root + path.sep)) {
    throw new Error(`Requested path is outside the project root ${root}.`);
  }
  return target;
}

export async function exists(filePath: string): Promise<boolean> {
  try {
    await fs.access(filePath);
    return true;
  } catch {
    return false;
  }
}

export async function readJson(filePath: string): Promise<Record<string, unknown> | null> {
  try {
    return JSON.parse(await fs.readFile(filePath, "utf8")) as Record<string, unknown>;
  } catch {
    return null;
  }
}

export async function detectProject(config: AppConfig) {
  const root = config.projectRoot;
  const composerPath = path.join(root, "composer.json");
  const appCodePath = path.join(root, "app", "code");
  const composer = await readJson(composerPath);
  const isMagento = Boolean(
    composer &&
    (
      await exists(path.join(root, "app", "bootstrap.php")) ||
      await exists(path.join(root, "bin", "magento")) ||
      (composer.require && typeof composer.require === "object" &&
        Object.keys(composer.require as Record<string, unknown>).some(k => k.startsWith("magento/")))
    )
  );

  const require = (composer?.require ?? {}) as Record<string, string>;
  const requireDev = (composer?.["require-dev"] ?? {}) as Record<string, string>;
  const magentoPackages = Object.entries({ ...require, ...requireDev })
    .filter(([name]) => name.startsWith("magento/") || name.startsWith("magento2/"))
    .map(([name, version]) => ({ name, version }));

  return {
    isMagentoProject: isMagento,
    projectRoot: root,
    composerJsonFound: Boolean(composer),
    editionHint: require["magento/product-enterprise-edition"]
      ? "Adobe Commerce (enterprise package detected)"
      : require["magento/product-community-edition"]
        ? "Magento Open Source (community package detected)"
        : "Not determined from root Composer requirements",
    phpConstraint: require.php ?? requireDev.php ?? null,
    magentoPackages,
    appCodeExists: await exists(appCodePath),
    envPhpExists: await exists(path.join(root, "app", "etc", "env.php")),
    note: "For security, app/etc/env.php is checked for existence only; its contents are never read."
  };
}

export async function listCustomModules(config: AppConfig) {
  const appCode = resolveProjectPath(config, "app/code");
  if (!(await exists(appCode))) return [];
  const vendors = await fs.readdir(appCode, { withFileTypes: true });
  const modules: Array<{ vendor: string; module: string; path: string }> = [];

  for (const vendor of vendors) {
    if (!vendor.isDirectory()) continue;
    const vendorPath = path.join(appCode, vendor.name);
    const entries = await fs.readdir(vendorPath, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.isDirectory()) {
        const modulePath = path.join(vendorPath, entry.name);
        if (await exists(path.join(modulePath, "registration.php"))) {
          modules.push({
            vendor: vendor.name,
            module: entry.name,
            path: path.relative(config.projectRoot, modulePath).split(path.sep).join("/")
          });
        }
      }
    }
  }
  return modules;
}

export interface ProjectSummary {
  edition: string;
  version?: string;
  php?: string;
}

const summaryCache = new Map<string, Promise<ProjectSummary>>();

/** Edition and installed version from composer.json / composer.lock (cached per root). */
export function projectSummary(root: string): Promise<ProjectSummary> {
  let p = summaryCache.get(root);
  if (!p) {
    p = (async () => {
      const composer = await readJson(path.join(root, "composer.json"));
      const lock = await readJson(path.join(root, "composer.lock"));
      const require = (composer?.require ?? {}) as Record<string, string>;
      const locked = new Map<string, string>();
      for (const key of ["packages", "packages-dev"]) for (const pkg of (lock?.[key] ?? []) as Array<{ name: string; version: string }>) locked.set(pkg.name, pkg.version);
      const has = (n: string) => n in require || locked.has(n);
      const edition = has("magento/product-enterprise-edition") ? "Adobe Commerce" : has("magento/product-community-edition") ? "Magento Open Source" : "Magento (edition not determined)";
      const version =
        locked.get("magento/product-enterprise-edition") ??
        locked.get("magento/product-community-edition") ??
        locked.get("magento/magento2-base") ??
        require["magento/product-enterprise-edition"] ??
        require["magento/product-community-edition"];
      return { edition, version, php: require.php };
    })();
    summaryCache.set(root, p);
  }
  return p;
}
