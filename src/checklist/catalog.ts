/**
 * Parsed review checklist with automation metadata, plus rendering helpers for
 * the `get_review_checklist` tool and `magento-review://checklist` resources.
 */
import { RULE_REGISTRY, type FileKind } from "../analyzers/types.js";
import { CHECKLIST_SOURCE, PERSONAS } from "./source.js";

export type CoverageMode = "automated" | "tool" | "ai";

export interface ChecklistItem {
  id: string;
  text: string;
  section?: string;
  rules: string[];
  tools: string[];
  mode: CoverageMode;
}

export interface ChecklistCategory {
  number: number;
  id: string;
  group: string;
  groupTitle: string;
  title: string;
  kinds: FileKind[];
  items: ChecklistItem[];
}

function parse(): ChecklistCategory[] {
  const cats: ChecklistCategory[] = [];
  let group = "";
  let groupTitle = "";
  let section: string | undefined;
  for (const raw of CHECKLIST_SOURCE.split("\n")) {
    const line = raw.trim();
    if (!line) continue;
    let m: RegExpExecArray | null;
    if ((m = /^# ([A-Z]) \| (.+)$/.exec(line))) {
      group = m[1];
      groupTitle = m[2];
      continue;
    }
    if ((m = /^## (\d+) \| ([\w,-]+) \| (.+)$/.exec(line))) {
      const number = Number(m[1]);
      cats.push({ number, id: `C${String(number).padStart(2, "0")}`, group, groupTitle, title: m[3], kinds: m[2].split(",") as FileKind[], items: [] });
      section = undefined;
      continue;
    }
    if ((m = /^### (.+)$/.exec(line))) {
      section = m[1];
      continue;
    }
    if (line.startsWith("- ")) {
      const cat = cats[cats.length - 1];
      const rules = [...line.matchAll(/\{auto:([^}]+)\}/g)].flatMap(x => x[1].split(",").map(s => s.trim()));
      const tools = [...line.matchAll(/\{tool:([^}]+)\}/g)].flatMap(x => x[1].split(",").map(s => s.trim()));
      const text = line.slice(2).replace(/\s*\{(auto|tool):[^}]+\}/g, "").trim();
      const n = cat.items.length + 1;
      cat.items.push({ id: `${cat.id}.${String(n).padStart(2, "0")}`, text, section, rules, tools, mode: rules.length ? "automated" : tools.length ? "tool" : "ai" });
    }
  }
  return cats;
}

export const CHECKLIST: ChecklistCategory[] = parse();

/** Catalog rule ids that are not registered (used by tests). */
export function unknownRuleRefs(): string[] {
  return [...new Set(CHECKLIST.flatMap(c => c.items.flatMap(i => i.rules)))].filter(r => !RULE_REGISTRY.has(r));
}

/** Map rule id → checklist item ids. */
export function ruleToItems(): Map<string, string[]> {
  const map = new Map<string, string[]>();
  for (const c of CHECKLIST) for (const i of c.items) for (const r of i.rules) map.set(r, [...(map.get(r) ?? []), i.id]);
  return map;
}

export function findCategory(key: string): ChecklistCategory | undefined {
  const k = key.trim().toLowerCase();
  return CHECKLIST.find(c => c.id.toLowerCase() === k || String(c.number) === k || c.title.toLowerCase() === k) ?? CHECKLIST.find(c => c.title.toLowerCase().includes(k));
}

export function categoriesForKinds(kinds: Iterable<FileKind>): ChecklistCategory[] {
  const set = new Set(kinds);
  return CHECKLIST.filter(c => c.kinds.some(k => set.has(k)));
}

export function coverageStats() {
  const items = CHECKLIST.flatMap(c => c.items);
  return {
    categories: CHECKLIST.length,
    items: items.length,
    automated: items.filter(i => i.mode === "automated").length,
    toolOnly: items.filter(i => i.mode === "tool").length,
    aiGuided: items.filter(i => i.mode === "ai").length,
    rules: RULE_REGISTRY.size
  };
}

const MODE_LABEL: Record<CoverageMode, string> = { automated: "🤖 Rule", tool: "🧰 Tool", ai: "🧠 AI" };

export interface ChecklistFilter {
  category?: string;
  fileKinds?: FileKind[];
  mode?: CoverageMode;
}

export function renderChecklist(filter: ChecklistFilter = {}): string {
  let cats = CHECKLIST;
  if (filter.category) {
    const c = findCategory(filter.category);
    cats = c ? [c] : [];
  }
  if (filter.fileKinds?.length) cats = cats.filter(c => c.kinds.some(k => filter.fileKinds!.includes(k)));
  const s = coverageStats();
  const out: string[] = [
    "# Magento 2 / Adobe Commerce Review Checklist",
    "",
    `Review as: ${PERSONAS.join(" · ")}.`,
    "",
    `Coverage: ${s.categories} categories, ${s.items} checks — ${s.automated} rule-assisted (built-in heuristics flag candidates; still confirm in context), ${s.toolOnly} via external analyzers only, ${s.aiGuided} AI-guided (verify by reading code). ${s.rules} built-in rules.`,
    "",
    "Legend: 🤖 Rule = built-in rule flags candidates (review_file / review_path / review_git_diff) · 🧰 Tool = run_static_analysis (PHPCS, PHPStan, PHPMD, ESLint, Stylelint, composer audit, php -l, xmllint) · 🧠 AI = verify by reading code. Every check still needs judgement: report only verified findings.",
    ""
  ];
  if (cats.length === 0) out.push(`_No category matches "${filter.category}". Use C01–C30 or a title._`);
  let currentGroup = "";
  for (const c of cats) {
    if (c.group !== currentGroup) {
      currentGroup = c.group;
      out.push(`## ${c.group}. ${c.groupTitle}`, "");
    }
    out.push(`### ${c.id} — ${c.number}. ${c.title}`, `_Applies to: ${c.kinds.join(", ")}_`, "");
    let section: string | undefined;
    for (const i of c.items) {
      if (filter.mode && i.mode !== filter.mode) continue;
      if (i.section && i.section !== section) {
        section = i.section;
        out.push(`**${section}**`);
      }
      const meta = [i.rules.length ? `rules: ${i.rules.join(", ")}` : "", i.tools.length ? `tools: ${i.tools.join(", ")}` : ""].filter(Boolean).join("; ");
      out.push(`- [${i.id}] ${MODE_LABEL[i.mode]} ${i.text}${meta ? ` _(${meta})_` : ""}`);
    }
    out.push("");
  }
  return out.join("\n").trimEnd() + "\n";
}

export function renderRules(kind?: FileKind): string {
  const items = ruleToItems();
  const rows = [...RULE_REGISTRY.values()].filter(r => !kind || r.kinds.includes(kind)).sort((a, b) => a.id.localeCompare(b.id));
  const out = ["| Rule | Severity | Applies to | Checks | Title |", "|------|----------|------------|--------|-------|"];
  for (const r of rows) out.push(`| \`${r.id}\` | ${r.severity} | ${r.kinds.join(", ")} | ${(items.get(r.id) ?? []).slice(0, 4).join(", ") || "—"} | ${r.title.replace(/\|/g, "\\|")} |`);
  return `# Built-in review rules (${rows.length})\n\n${out.join("\n")}\n`;
}
