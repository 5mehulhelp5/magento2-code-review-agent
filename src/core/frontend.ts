/**
 * Frontend technology detection (Hyvä/Alpine vs Luma/RequireJS/Knockout,
 * Breeze, PWA Studio) for the project, each theme and each file, so JS rules
 * are only applied where they make sense.
 */
import fs from "node:fs/promises";
import path from "node:path";
import { exists, readJson } from "./project.js";
import type { FrontendStack } from "../analyzers/types.js";

export interface ThemeInfo {
  code: string;
  path: string;
  parent?: string;
  stack: FrontendStack;
}

export interface FrontendProfile {
  projectStack: FrontendStack;
  hyvaInstalled: boolean;
  hyvaVersion?: string;
  breezeInstalled: boolean;
  pwaStudio: boolean;
  msiInstalled: boolean;
  themes: ThemeInfo[];
  evidence: string[];
}

const KNOWN_PARENTS: Record<string, FrontendStack> = {
  "Hyva/default": "hyva",
  "Hyva/reset": "hyva",
  "Hyva/default-csp": "hyva",
  "Magento/luma": "luma",
  "Magento/blank": "luma",
  "Swissup/breeze-blank": "breeze",
  "Swissup/breeze-evolution": "breeze"
};

async function lockPackages(root: string): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  const lock = await readJson(path.join(root, "composer.lock"));
  for (const key of ["packages", "packages-dev"]) {
    for (const p of ((lock?.[key] ?? []) as Array<{ name: string; version: string }>)) out.set(p.name, p.version);
  }
  const composer = await readJson(path.join(root, "composer.json"));
  for (const k of ["require", "require-dev"]) {
    for (const [n, v] of Object.entries((composer?.[k] ?? {}) as Record<string, string>)) if (!out.has(n)) out.set(n, v);
  }
  return out;
}

export async function detectFrontend(root: string): Promise<FrontendProfile> {
  const evidence: string[] = [];
  const pkgs = await lockPackages(root);
  const hyvaPkg = [...pkgs.keys()].find(n => n.startsWith("hyva-themes/magento2-default-theme") || n === "hyva-themes/magento2-theme-module");
  let hyvaInstalled = Boolean(hyvaPkg) || (await exists(path.join(root, "vendor", "hyva-themes")));
  if (hyvaPkg) evidence.push(`Composer package ${hyvaPkg} ${pkgs.get(hyvaPkg) ?? ""}`.trim());
  const breezeInstalled = [...pkgs.keys()].some(n => n.startsWith("swissup/breeze"));
  if (breezeInstalled) evidence.push("Composer package swissup/breeze*");
  const pwaStudio = await exists(path.join(root, "pwa-studio")) || [...pkgs.keys()].some(n => n.startsWith("magento/pwa"));
  const msiInstalled = [...pkgs.keys()].some(n => n === "magento/inventory-metapackage" || n.startsWith("magento/module-inventory")) || (await exists(path.join(root, "vendor", "magento", "module-inventory-api")));
  if (msiInstalled) evidence.push("Magento Inventory (MSI) packages present");

  const themes: ThemeInfo[] = [];
  const designRoot = path.join(root, "app", "design", "frontend");
  try {
    for (const v of await fs.readdir(designRoot, { withFileTypes: true })) {
      if (!v.isDirectory()) continue;
      for (const t of await fs.readdir(path.join(designRoot, v.name), { withFileTypes: true })) {
        if (!t.isDirectory()) continue;
        const dir = path.join(designRoot, v.name, t.name);
        let parent: string | undefined;
        try {
          const xml = await fs.readFile(path.join(dir, "theme.xml"), "utf8");
          parent = /<parent>\s*([^<\s]+)\s*<\/parent>/.exec(xml)?.[1];
        } catch {
          /* no theme.xml */
        }
        const tailwind = await exists(path.join(dir, "web", "tailwind"));
        themes.push({ code: `${v.name}/${t.name}`, path: path.relative(root, dir).split(path.sep).join("/"), parent, stack: tailwind ? "hyva" : "unknown" });
      }
    }
  } catch {
    /* no themes */
  }
  const byCode = new Map(themes.map(t => [t.code, t]));
  const resolve = (t: ThemeInfo, depth = 0): FrontendStack => {
    if (t.stack !== "unknown") return t.stack;
    if (!t.parent || depth > 10) return "unknown";
    if (KNOWN_PARENTS[t.parent]) return KNOWN_PARENTS[t.parent];
    const p = byCode.get(t.parent);
    return p ? resolve(p, depth + 1) : /^Hyva\//.test(t.parent) ? "hyva" : "unknown";
  };
  for (const t of themes) {
    t.stack = resolve(t);
    evidence.push(`Theme ${t.code} → ${t.stack}${t.parent ? ` (parent ${t.parent})` : ""}`);
  }
  if (themes.some(t => t.stack === "hyva")) hyvaInstalled = true;

  const stacks = new Set(themes.map(t => t.stack).filter(s => s !== "unknown"));
  const projectStack: FrontendStack = stacks.size === 1 ? [...stacks][0] : hyvaInstalled ? "hyva" : breezeInstalled ? "breeze" : pwaStudio ? "pwa" : stacks.size > 1 ? "unknown" : "luma";
  return { projectStack, hyvaInstalled, hyvaVersion: hyvaPkg ? pkgs.get(hyvaPkg) : undefined, breezeInstalled, pwaStudio, msiInstalled, themes, evidence };
}

/** Frontend technology a single file belongs to. */
export function fileFrontend(relPath: string, source: string, profile: FrontendProfile): FrontendStack {
  const p = relPath.replace(/\\/g, "/");
  const theme = profile.themes.find(t => p.startsWith(t.path + "/"));
  if (theme) return theme.stack;
  if (/\/view\/adminhtml\//.test(p)) return "luma";
  if (/(^|\/)(Hyva|hyva)[^/]*\//.test(p) || /Hyva\\|hyva-themes/.test(source) || /\$hyva|hyva_/.test(source)) return "hyva";
  if (/x-data\s*=|x-init\s*=|@click\.|x-on:/.test(source) && !/x-magento-init|data-mage-init/.test(source)) return "hyva";
  if (/x-magento-init|data-mage-init|define\s*\(\s*\[|require\s*\(\s*\[|data-bind\s*=/.test(source)) return "luma";
  return profile.projectStack === "hyva" && /\/view\/frontend\//.test(p) ? "unknown" : profile.projectStack;
}
