import { lineIndex, lineOf, type Masked } from "./source.js";
import { makeFinding, type FileContext, type ReviewFinding, type RuleMeta } from "./types.js";

/** A declarative pattern rule evaluated line by line (or across the whole text with `multiline`). */
export interface PatternRule extends RuleMeta {
  pattern: RegExp;
  /** Which text to match: comment-free `bare` (strings blanked, default), `code` (strings kept) or `raw`. */
  on?: "bare" | "code" | "raw";
  /** Apply only when the project-relative path matches. */
  path?: RegExp;
  /** Skip when the project-relative path matches. */
  notPath?: RegExp;
  /** Skip a match when the raw line matches this pattern. */
  exclude?: RegExp;
  /** Extra condition on the whole file. */
  when?: (ctx: FileContext, texts: Texts) => boolean;
  /** Match across line breaks. */
  multiline?: boolean;
  /** Report at most one finding per file. */
  once?: boolean;
}

export interface Texts extends Masked {
  raw: string;
  lines: string[];
  starts: number[];
}

export function texts(raw: string, masked: Masked): Texts {
  return { ...masked, raw, lines: raw.split(/\r?\n/), starts: lineIndex(raw) };
}

export function runPatternRules(rules: PatternRule[], t: Texts, ctx: FileContext): ReviewFinding[] {
  const out: ReviewFinding[] = [];
  for (const rule of rules) {
    if (!rule.kinds.includes(ctx.kind)) continue;
    if (rule.path && !rule.path.test(ctx.path)) continue;
    if (rule.notPath && rule.notPath.test(ctx.path)) continue;
    if (rule.when && !rule.when(ctx, t)) continue;
    const text = rule.on === "code" ? t.code : rule.on === "raw" ? t.raw : t.bare;
    if (rule.multiline) {
      const re = new RegExp(rule.pattern.source, rule.pattern.flags.includes("g") ? rule.pattern.flags : rule.pattern.flags + "g");
      let m: RegExpExecArray | null;
      while ((m = re.exec(text))) {
        const line = lineOf(t.starts, m.index);
        if (rule.exclude && rule.exclude.test(t.lines[line - 1] ?? "")) continue;
        out.push(makeFinding(rule, line, t.lines[line - 1] ?? m[0]));
        if (rule.once) break;
        if (m[0].length === 0) re.lastIndex++;
      }
      continue;
    }
    const lines = text.split(/\r?\n/);
    for (let i = 0; i < lines.length; i++) {
      if (!rule.pattern.test(lines[i])) continue;
      if (rule.exclude && rule.exclude.test(t.lines[i] ?? "")) continue;
      out.push(makeFinding(rule, i + 1, t.lines[i] ?? ""));
      if (rule.once) break;
    }
  }
  return out;
}
