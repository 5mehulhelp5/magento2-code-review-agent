import { test } from "node:test";
import assert from "node:assert/strict";
import { groupFindings, relevantAiChecks } from "../src/report/evidence.js";
import type { ReviewFinding } from "../src/analyzers/types.js";
import type { FrontendProfile } from "../src/core/frontend.js";

const f = (o: Partial<ReviewFinding>): ReviewFinding => ({
  ruleId: "R", category: "c", severity: "low", confidence: "high", title: "T", line: 1, evidence: "", explanation: "", recommendation: "",
  requiresManualVerification: false, file: "a.php", source: "built-in", ...o
});
const fe = { projectStack: "hyva", hyvaInstalled: true, breezeInstalled: false, pwaStudio: false, msiInstalled: false, themes: [], evidence: [] } as FrontendProfile;

test("groups same rule and message per file, keeps distinct messages apart", () => {
  const g = groupFindings([
    f({ line: 9, ruleId: "phpcs:Line", source: "phpcs", title: "Line exceeds 120 characters; contains 130" }),
    f({ line: 3, ruleId: "phpcs:Line", source: "phpcs", title: "Line exceeds 120 characters; contains 141" }),
    f({ line: 5, ruleId: "phpstan:error", source: "phpstan", title: "Call to undefined method A::x()", severity: "medium" }),
    f({ line: 6, ruleId: "phpstan:error", source: "phpstan", title: "Call to undefined method B::y()", severity: "medium" })
  ]);
  assert.equal(g.length, 3);
  assert.equal(g[0].severity, "medium");
  assert.deepEqual(g.find(x => x.ruleId === "phpcs:Line")!.lines, [3, 9]);
});

test("Hyvä-only scope never lists RequireJS/Knockout checks", () => {
  const rc = relevantAiChecks({ kinds: { phtml: 2, js: 1 }, facets: ["hyva-frontend", "ui"], frontend: fe });
  const ids = rc.categories.map(c => c.category.id);
  assert.ok(ids.includes("C23"));
  assert.ok(!ids.includes("C19") && !ids.includes("C20"));
  assert.ok(rc.skipped.some(s => s.startsWith("C19")));
});

test("Luma scope skips Hyvä checks and business sections it does not touch", () => {
  const rc = relevantAiChecks({ kinds: { php: 3, js: 1 }, facets: ["luma-frontend", "checkout"], frontend: { ...fe, projectStack: "luma" } });
  const ids = rc.categories.map(c => c.category.id);
  assert.ok(!ids.includes("C23"));
  const c29 = rc.categories.find(c => c.category.id === "C29");
  assert.ok(c29 && c29.items.some(i => /quote/i.test(i.text)));
  assert.ok(!c29!.items.some(i => /salable|reservation/i.test(i.text)));
});
