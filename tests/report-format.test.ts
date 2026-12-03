import { test } from "node:test";
import assert from "node:assert/strict";
import { cell, dedupeFindings, renderReviewReport, type ReportFinding } from "../src/report/format.js";
import { analyzePhp } from "../src/analyzers/php-heuristics.js";
import { toReportFinding } from "../src/tools/register.js";

const base: ReportFinding = {
  severity: "medium",
  file: "app/code/Vendor/Module/Model/Foo.php",
  line: 10,
  issue: "Direct ObjectManager usage",
  impact: "Hidden dependencies",
  fix: "Use constructor DI"
};

test("renders all four sections in order", () => {
  const md = renderReviewReport({ findings: [base] });
  const idx = ["## 1. Review Findings", "## 2. Overall Assessment", "## 3. Roadmap Recommendations", "## 4. Next Steps"].map(h =>
    md.indexOf(h)
  );
  idx.forEach(i => assert.ok(i >= 0));
  assert.deepEqual([...idx].sort((a, b) => a - b), idx);
  assert.match(md, /\| # \| Severity \| File \| Issue \/ Gap \| Impact \| Recommended Fix \|/);
  for (const m of ["Architecture", "Security", "Code Quality", "Test Coverage", "Documentation", "Production Readiness"]) {
    assert.match(md, new RegExp(`\\| ${m} \\|`));
  }
});

test("sorts by severity, uses emoji labels and file:line", () => {
  const md = renderReviewReport({
    findings: [
      { ...base, severity: "low", issue: "Low issue" },
      { ...base, severity: "critical", issue: "Critical issue", line: 3 }
    ]
  });
  assert.match(md, /\| 1 \| 🔴 Critical \| `app\/code\/Vendor\/Module\/Model\/Foo\.php:3` \|/);
  assert.match(md, /\| 2 \| 🔵 Low \|/);
});

test("merges duplicates and keeps the highest severity", () => {
  const merged = dedupeFindings([base, { ...base }, { ...base, line: 20, severity: "high" }]);
  assert.equal(merged.length, 1);
  assert.equal(merged[0].severity, "high");
  assert.deepEqual(merged[0].lines, [10, 20]);
  assert.match(renderReviewReport({ findings: merged }), /Foo\.php:10,20/);
});

test("shows implementation status and caps next steps at 5", () => {
  const md = renderReviewReport({
    findings: [{ ...base, status: "missing" }],
    roadmap: [{ priority: "P1", item: "PHPStan adapter", benefit: "Type safety", status: "partial" }],
    nextSteps: ["a", "b", "c", "d", "e", "f", "a"]
  });
  assert.match(md, /\*\*Missing:\*\* Direct ObjectManager usage/);
  assert.match(md, /PHPStan adapter _\(Partial\)_/);
  assert.match(md, /5\. e/);
  assert.doesNotMatch(md, /6\. /);
});

test("escapes pipes and newlines in table cells", () => {
  assert.equal(cell("a | b\nc"), "a \\| b c");
  assert.equal(cell(""), "—");
});

test("maps heuristic findings into the report layout", () => {
  const src = "<?php\n$x = \\Magento\\Framework\\App\\ObjectManager::getInstance();\nvar_dump($x);\n";
  const rows = analyzePhp(src).map(f => toReportFinding("app/code/V/M/X.php", f));
  const md = renderReviewReport({ findings: rows });
  assert.match(md, /`app\/code\/V\/M\/X\.php:2` \| Direct ObjectManager usage detected \(verify manually\)/);
  assert.match(md, /`app\/code\/V\/M\/X\.php:3`/);
});
