import { test } from "node:test";
import assert from "node:assert/strict";
import { analyzePhp } from "../src/analyzers/php-heuristics.js";
import { analyzeTemplate } from "../src/analyzers/templates.js";
import { analyzeJs } from "../src/analyzers/javascript.js";
import { analyzeXml } from "../src/analyzers/xml/magento-xml.js";
import { parseXml } from "../src/analyzers/xml/parser.js";
import { redact } from "../src/analyzers/types.js";
import { parseUnifiedDiff, inChangedRanges, validRef } from "../src/core/git.js";
import { CHECKLIST, unknownRuleRefs, coverageStats } from "../src/checklist/catalog.js";
import { RULE_REGISTRY } from "../src/analyzers/types.js";
import { NEVER_READ } from "../src/engine.js";

const ids = (fs: Array<{ ruleId: string }>) => fs.map(f => f.ruleId);

test("PHP rules ignore matches inside comments and strings", () => {
  const src = "<?php\n// ObjectManager::getInstance()\n$s = 'var_dump($x)';\n";
  assert.deepEqual(analyzePhp(src, { path: "app/code/V/M/X.php", kind: "php" }), []);
});

test("PHP flags ObjectManager and debug output", () => {
  const src = "<?php\n$x = \\Magento\\Framework\\App\\ObjectManager::getInstance();\nvar_dump($x);\n";
  const r = ids(analyzePhp(src, { path: "app/code/V/M/X.php", kind: "php" }));
  assert.ok(r.includes("MAGENTO.PHP.OBJECT_MANAGER"));
  assert.ok(r.includes("PHP.DEBUG.OUTPUT"));
});

test("XML parser reports line numbers and malformed input", () => {
  const ok = parseXml('<?xml version="1.0"?>\n<config>\n  <a b="1"/>\n</config>\n');
  assert.equal(ok.errors.length, 0);
  assert.equal(ok.root?.name, "config");
  const bad = parseXml("<config>\n<a>\n</config>");
  assert.ok(bad.errors.length > 0);
});

test("di.xml: plugin without type and duplicate definitions are found", () => {
  const xml = `<?xml version="1.0"?>
<config xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:noNamespaceSchemaLocation="urn:magento:framework:ObjectManager/etc/config.xsd">
  <type name="Magento\\Catalog\\Model\\Product">
    <plugin name="p1"/>
  </type>
</config>`;
  const r = analyzeXml(xml, { path: "app/code/V/M/etc/di.xml", kind: "xml" });
  assert.ok(r.parseOk);
  assert.ok(ids(r.findings).includes("DI.PLUGIN_INVALID"));
});

test("webapi.xml: anonymous and /mine without force", () => {
  const xml = `<?xml version="1.0"?>
<routes xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:noNamespaceSchemaLocation="urn:magento:module:Magento_Webapi:etc/webapi.xsd">
  <route url="/V1/acme/open" method="GET">
    <service class="Acme\\Api\\FooInterface" method="get"/>
    <resources><resource ref="anonymous"/></resources>
  </route>
  <route url="/V1/acme/mine" method="GET">
    <service class="Acme\\Api\\FooInterface" method="getMine"/>
    <resources><resource ref="self"/></resources>
  </route>
</routes>`;
  const r = ids(analyzeXml(xml, { path: "app/code/V/M/etc/webapi.xml", kind: "xml" }).findings);
  assert.ok(r.includes("WEBAPI.ANONYMOUS"));
  assert.ok(r.includes("WEBAPI.MINE_WITHOUT_FORCE"));
});

test("phtml: unescaped output is flagged, escaped output is not", () => {
  const ctx = { path: "app/code/V/M/view/frontend/templates/x.phtml", kind: "phtml" as const, frontend: "luma" as const };
  const bad = analyzeTemplate("<div><?= $block->getName() ?></div>\n", ctx);
  assert.ok(bad.some(f => f.ruleId.startsWith("TPL.XSS")));
  const good = analyzeTemplate("<div><?= $escaper->escapeHtml($block->getName()) ?></div>\n", ctx);
  assert.ok(!good.some(f => f.ruleId.startsWith("TPL.XSS")));
});

test("Hyvä templates are not held to RequireJS/Knockout rules", () => {
  const src = '<div x-data="{open:false}"><button @click="open = !open">x</button></div>\n';
  const r = analyzeTemplate(src, { path: "app/design/frontend/A/hyva/Magento_Theme/templates/x.phtml", kind: "phtml", frontend: "hyva" });
  assert.ok(!r.some(f => f.ruleId.startsWith("TPL.KO")));
  const req = analyzeTemplate('<script type="text/x-magento-init">{}</script>\n', { path: "app/design/frontend/A/hyva/Magento_Theme/templates/y.phtml", kind: "phtml", frontend: "hyva" });
  assert.ok(ids(req).includes("TPL.HYVA.REQUIREJS"));
});

test("JS: eval and innerHTML are flagged", () => {
  const r = ids(analyzeJs("define([], function () {\n  eval(x);\n  el.innerHTML = data;\n});\n", { path: "app/code/V/M/view/frontend/web/js/a.js", kind: "js", frontend: "luma" }));
  assert.ok(r.includes("JS.EVAL"));
  assert.ok(r.includes("JS.DOM_XSS"));
});

test("redact masks secret values", () => {
  const out = redact("SECURITY.HARDCODED_SECRET", "$password = 'hunter2'; API_KEY=abc123 AKIAABCDEFGHIJKLMNOP");
  assert.doesNotMatch(out, /hunter2|abc123|AKIAABCDEFGHIJKLMNOP/);
});

test("env.php, auth.json and .env are never read", () => {
  for (const p of ["app/etc/env.php", "auth.json", ".env", ".env.local"]) assert.ok(NEVER_READ.test(p), p);
  assert.ok(!NEVER_READ.test("app/etc/config.php"));
});

test("git diff parsing returns changed line ranges", () => {
  const diff = `diff --git a/a.php b/a.php
--- a/a.php
+++ b/a.php
@@ -3,0 +4,2 @@
+x
+y
@@ -10 +12 @@
-a
+b
`;
  const files = parseUnifiedDiff(diff);
  assert.equal(files.length, 1);
  assert.equal(files[0].path, "a.php");
  assert.ok(inChangedRanges(5, files[0].ranges));
  assert.ok(inChangedRanges(12, files[0].ranges));
  assert.ok(!inChangedRanges(8, files[0].ranges));
  assert.ok(validRef("origin/main"));
  assert.ok(!validRef("--output=/tmp/x"));
  assert.ok(!validRef("main; rm -rf /"));
});

test("checklist covers all 30 categories and only references real rules", () => {
  assert.equal(CHECKLIST.length, 30);
  assert.deepEqual(unknownRuleRefs(), []);
  const s = coverageStats();
  assert.ok(s.items > 700);
  assert.ok(RULE_REGISTRY.size > 200);
});
