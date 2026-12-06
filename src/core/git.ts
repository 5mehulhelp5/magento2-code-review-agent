/**
 * Git helpers for change-based reviews (git diff) and tracked-file checks.
 * Uses execFile (no shell) with validated arguments.
 */
import { execFile } from "node:child_process";
import { promisify } from "node:util";

const run = promisify(execFile);

export interface ChangedFile {
  path: string;
  status: "added" | "modified" | "renamed" | "untracked";
  /** Inclusive [start, end] ranges of added/changed lines in the new file. */
  ranges: Array<[number, number]>;
}

export function validRef(ref: string): boolean {
  return /^[\w./~^@{}:+-]+$/.test(ref) && !ref.startsWith("-") && ref.length < 200;
}

async function git(root: string, args: string[]): Promise<string> {
  const { stdout } = await run("git", ["-C", root, ...args], { maxBuffer: 64 * 1024 * 1024, timeout: 60_000 });
  return stdout;
}

export async function isGitRepo(root: string): Promise<boolean> {
  try {
    return (await git(root, ["rev-parse", "--is-inside-work-tree"])).trim() === "true";
  } catch {
    return false;
  }
}

export async function isTracked(root: string, rel: string): Promise<boolean> {
  try {
    await git(root, ["ls-files", "--error-unmatch", "--", rel]);
    return true;
  } catch {
    return false;
  }
}

export function parseUnifiedDiff(diff: string): ChangedFile[] {
  const files: ChangedFile[] = [];
  let current: ChangedFile | null = null;
  for (const line of diff.split("\n")) {
    if (line.startsWith("diff --git ")) {
      current = null;
      continue;
    }
    if (line.startsWith("+++ ")) {
      const p = line.slice(4).trim();
      if (p === "/dev/null") {
        current = null;
        continue;
      }
      current = { path: p.replace(/^b\//, ""), status: "modified", ranges: [] };
      files.push(current);
      continue;
    }
    if (line.startsWith("new file mode") && files.length) continue;
    const h = /^@@ -\d+(?:,\d+)? \+(\d+)(?:,(\d+))? @@/.exec(line);
    if (h && current) {
      const start = Number(h[1]);
      const count = h[2] === undefined ? 1 : Number(h[2]);
      if (count > 0) current.ranges.push([start, start + count - 1]);
    }
  }
  return files;
}

export async function changedFiles(root: string, opts: { base?: string; staged?: boolean; includeUntracked?: boolean }): Promise<ChangedFile[]> {
  const args = ["diff", "--no-color", "--no-ext-diff", "--unified=0", "--diff-filter=ACMR", "-M"];
  if (opts.staged) args.push("--cached");
  if (opts.base) {
    if (!validRef(opts.base)) throw new Error("Invalid git ref.");
    args.push(opts.base);
  }
  args.push("--");
  const files = parseUnifiedDiff(await git(root, args));
  const status = await git(root, ["diff", "--name-status", "--diff-filter=ACMR", ...(opts.staged ? ["--cached"] : []), ...(opts.base ? [opts.base] : []), "--"]).catch(() => "");
  for (const l of status.split("\n")) {
    const [s, ...rest] = l.split("\t");
    const p = rest[rest.length - 1];
    const f = files.find(x => x.path === p);
    if (f && s) f.status = s.startsWith("A") ? "added" : s.startsWith("R") ? "renamed" : "modified";
  }
  if (opts.includeUntracked && !opts.base && !opts.staged) {
    const untracked = await git(root, ["ls-files", "--others", "--exclude-standard"]);
    for (const p of untracked.split("\n").map(s => s.trim()).filter(Boolean)) files.push({ path: p, status: "untracked", ranges: [[1, Number.MAX_SAFE_INTEGER]] });
  }
  return files;
}

export function inChangedRanges(line: number, ranges: Array<[number, number]>): boolean {
  return ranges.some(([a, b]) => line >= a && line <= b);
}
