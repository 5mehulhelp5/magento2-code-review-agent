import { existsSync, statSync } from "node:fs";
import path from "node:path";

export interface AppConfig {
  projectRoot: string;
  reviewProfile: string;
  maxFileBytes: number;
}

/**
 * Returns a usable project root from MAGENTO_PROJECT_ROOT, or undefined.
 * An editor can pass a placeholder it did not expand (for example the literal
 * text "${workspaceFolder}"), or a path that does not exist. Both are ignored
 * so the server falls back to the folder it was started in.
 */
export function resolveProjectRoot(raw: string | undefined, cwd: string = process.cwd()): { root: string; ignored?: string } {
  const value = raw?.trim();
  if (!value) return { root: path.resolve(cwd) };
  if (/\$\{[^}]*\}|\$[A-Za-z_][A-Za-z0-9_]*/.test(value)) {
    return { root: path.resolve(cwd), ignored: `MAGENTO_PROJECT_ROOT contains an unexpanded variable (${value})` };
  }
  const candidate = path.resolve(cwd, value);
  try {
    if (statSync(candidate).isDirectory()) return { root: candidate };
  } catch {
    // fall through
  }
  return { root: path.resolve(cwd), ignored: `MAGENTO_PROJECT_ROOT is not an existing folder (${value})` };
}

/** Files that mark a Magento root: bin/magento or app/etc/di.xml. */
const MAGENTO_MARKERS = [path.join("bin", "magento"), path.join("app", "etc", "di.xml")];

/**
 * Walks up from `start` to the nearest folder that holds a Magento root marker.
 * Returns `start` when none is found, so the open folder is always the default.
 */
export function findMagentoRoot(start: string): string {
  let dir = path.resolve(start);
  for (;;) {
    if (MAGENTO_MARKERS.some(m => existsSync(path.join(dir, m)))) return dir;
    const parent = path.dirname(dir);
    if (parent === dir) return path.resolve(start);
    dir = parent;
  }
}

export function loadConfig(): AppConfig {
  const resolved = resolveProjectRoot(process.env.MAGENTO_PROJECT_ROOT);
  const ignored = resolved.ignored;
  const root = findMagentoRoot(resolved.root);
  if (ignored) {
    process.stderr.write(`[magento-review] ${ignored}; using ${root} instead.\n`);
  }
  const parsedMax = Number.parseInt(process.env.MAGENTO_MAX_FILE_BYTES || "500000", 10);
  return {
    projectRoot: root,
    reviewProfile: process.env.MAGENTO_REVIEW_PROFILE || "standard",
    maxFileBytes: Number.isFinite(parsedMax) && parsedMax > 0 ? parsedMax : 500000
  };
}
