# Template output escaping (Luma and Hyvä)

Load this when reviewing any `.phtml` file.

Use `$escaper` (`Magento\Framework\Escaper`) for every value that is not a literal:

| Context | Call |
|---------|------|
| HTML text | `$escaper->escapeHtml($value)` |
| HTML text keeping a few tags | `$escaper->escapeHtml($value, ['a', 'strong'])` |
| Attribute value (also JSON in an attribute) | `$escaper->escapeHtmlAttr($value)` |
| URL in `href`/`src`/`action` | `$escaper->escapeUrl($url)` |
| JavaScript string | `$escaper->escapeJs($value)` |

- Inside an `on*=` attribute: `escapeJs` first, then `escapeHtmlAttr`. Better, remove the inline handler.
- JSON inside `<script>` needs no HTML escaping; JSON inside an attribute needs `escapeHtmlAttr`.
- `__('...')` output is not escaped by itself.
- POST forms include the form key (Luma adds it automatically through `mage/common.js`; on Hyvä check the form renders it, for example with `$block->getBlockHtml('formkey')`).
- `/* @noEscape */` is only acceptable on trusted, already-rendered HTML such as child block output.
- Inline scripts on Luma pages go through `$secureRenderer->renderTag(...)`; on Hyvä through `$hyvaCsp->registerInlineScript()` when CSP is used. Details in the security skill's `output-escaping-and-csp.md`.

phpcs with the Magento2 standard runs the `Magento2.Security.XssTemplate` sniff on templates; its findings appear with the `[phpcs]` prefix.

## Sources (checked 2026-12-08)

- https://developer.adobe.com/commerce/php/development/security/cross-site-scripting
- https://developer.adobe.com/commerce/php/development/security/cross-site-request-forgery/
- https://docs.hyva.io/hyva-themes/writing-code/csp/csp-compatibility.html
