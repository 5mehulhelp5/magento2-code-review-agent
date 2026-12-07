# Magento Frontend Review Skill

Checklist categories C18–C26 (JavaScript, RequireJS, UI components/Knockout, JS security and performance, Hyvä/Alpine.js, LESS/CSS, phtml, theme architecture).

1. The `review_path` / `review_git_diff` evidence reports the stack of each theme (Hyvä, Luma, Breeze, PWA); each file is reviewed against its own stack (`detect_frontend_stack` only for a standalone question).
   - Hyvä: Alpine.js and Tailwind rules; flag RequireJS, `x-magento-init`, `data-mage-init`, jQuery or Knockout use. Do not apply RequireJS/Knockout requirements.
   - Luma: RequireJS module structure, mixins, UI components, Knockout bindings, LESS variables and `_module.less` / `_extend.less`.
2. Templates: every `<?= ?>` output must use the right escaper (`escapeHtml`, `escapeHtmlAttr`, `escapeUrl`, `escapeJs`, `escapeCss`); POST forms need `getBlockHtml('formkey')`; inline scripts need `$secureRenderer` for CSP.
3. Never recommend removing a JS dependency because it looks unused in one file. Check `requirejs-config.js` map/paths/mixins, layout XML and templates first; the analyzer reports such cases as "verify manually".
4. `eslint` and `stylelint` run by default inside `review_path` / `review_git_diff` when the project has them.
