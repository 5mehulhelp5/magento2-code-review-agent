import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { resolveProjectRoot } from "../src/core/config.js";

const cwd = mkdtempSync(path.join(tmpdir(), "mrv-cwd-"));

test("unset or blank MAGENTO_PROJECT_ROOT uses the start folder", () => {
  assert.deepEqual(resolveProjectRoot(undefined, cwd), { root: cwd });
  assert.deepEqual(resolveProjectRoot("   ", cwd), { root: cwd });
});

test("unexpanded editor placeholders are ignored", () => {
  for (const raw of ["${workspaceFolder}", "${env:HOME}/shop", "$HOME/shop"]) {
    const r = resolveProjectRoot(raw, cwd);
    assert.equal(r.root, cwd);
    assert.match(r.ignored ?? "", /unexpanded/);
  }
});

test("a missing folder or a file is ignored", () => {
  assert.match(resolveProjectRoot(path.join(cwd, "nope"), cwd).ignored ?? "", /not an existing folder/);
  const file = path.join(cwd, "file.txt");
  writeFileSync(file, "x");
  assert.equal(resolveProjectRoot(file, cwd).root, cwd);
});

test("an existing folder is used, relative paths resolve from the start folder", () => {
  const other = mkdtempSync(path.join(tmpdir(), "mrv-root-"));
  assert.deepEqual(resolveProjectRoot(other, cwd), { root: other });
  assert.deepEqual(resolveProjectRoot(".", cwd), { root: cwd });
});

test("walks up from a subfolder to the Magento root, else keeps the open folder", async () => {
  const { findMagentoRoot } = await import("../src/core/config.js");
  const { mkdirSync } = await import("node:fs");
  const shop = mkdtempSync(path.join(tmpdir(), "mrv-shop-"));
  mkdirSync(path.join(shop, "bin"));
  writeFileSync(path.join(shop, "bin", "magento"), "");
  const sub = path.join(shop, "app", "code", "Acme");
  mkdirSync(sub, { recursive: true });
  assert.equal(findMagentoRoot(sub), shop);
  assert.equal(findMagentoRoot(shop), shop);
  const plain = mkdtempSync(path.join(tmpdir(), "mrv-plain-"));
  assert.equal(findMagentoRoot(plain), plain);
});

test("every tool result names the project root, except the final report", async () => {
  const { withProjectRoot } = await import("../src/tools/register.js");
  const registered = new Map<string, (...a: unknown[]) => Promise<{ content: { text?: string }[]; isError?: boolean }>>();
  const fake = { registerTool: (name: string, _m: unknown, cb: never) => { registered.set(name, cb); } };
  const server = withProjectRoot(fake as never, "/shop");
  server.registerTool("review_file", {}, async () => ({ content: [{ type: "text" as const, text: "ok" }] }));
  server.registerTool("review_git_diff", {}, async () => { throw new Error("not git"); });
  server.registerTool("format_review_report", {}, async () => ({ content: [{ type: "text" as const, text: "report" }] }));
  const ok = await registered.get("review_file")!();
  assert.deepEqual(ok.content.map(c => c.text), ["ok", "Project root used: /shop"]);
  const err = await registered.get("review_git_diff")!();
  assert.equal(err.isError, true);
  assert.deepEqual(err.content.map(c => c.text), ["not git", "Project root used: /shop"]);
  const rep = await registered.get("format_review_report")!();
  assert.deepEqual(rep.content.map(c => c.text), ["report"]);
});
