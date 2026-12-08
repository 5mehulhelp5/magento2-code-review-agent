# Output escaping and Content Security Policy

Load this when a review covers `.phtml` templates, PHP that builds HTML, inline scripts or styles, or `csp_whitelist.xml`.

## Escaping by context

Use `Magento\Framework\Escaper`. In `.phtml` templates it is available as `$escaper`; in PHP classes, inject it.

| Output goes into | Method |
|------------------|--------|
| HTML text that must not contain markup | `escapeHtml($value)` |
| HTML text that may keep a few tags (for example a translated string with a link) | `escapeHtml($value, ['a', 'strong'])` |
| An HTML attribute value, including JSON placed in an attribute | `escapeHtmlAttr($value)` |
| A URL in `href`, `src`, `action` | `escapeUrl($url)` |
| A JavaScript string or variable name | `escapeJs($value)` |

- With the allowed-tags form, only `id`, `class`, `href`, `style` and `title` attributes survive on allowed tags. `script`, `img`, `iframe`, `embed`, `video`, `audio`, `source` and `object` can never be allowed.
- JavaScript inside an HTML attribute (for example `onclick`) needs `escapeJs` first, then `escapeHtmlAttr`. Better: remove the inline handler (see CSP below).
- JSON written inside a `<script>` element needs no HTML escaping; JSON inside an attribute needs `escapeHtmlAttr`.
- A translated string is not safe by itself: `__('...')` output still goes through `escapeHtml`.

Static check: the Magento coding standard's `Magento2.Security.XssTemplate` sniff (phpcs) checks `echo`/`<?=` in templates. It accepts escaper calls, methods with `Html` in the name, casts, `count()`, string literals and output marked `/* @noEscape */`. A `@noEscape` comment silences the sniff, so treat every `@noEscape` on a value that can contain user or admin input as a finding to verify.

What to flag:
- `<?= $block->getSomething() ?>` with no escaper, where the value can come from a request, the database or admin config.
- The wrong escaper for the context (for example `escapeHtml` on a URL in `href`, which does not block `javascript:` URLs; use `escapeUrl`).
- `/* @noEscape */` on anything that is not already-rendered trusted HTML (such as child block HTML).

## Content Security Policy (Magento_Csp)

- Modes per area: report-only (violations logged) or restrict (violations blocked). Set in `etc/config.xml` under `default/csp/mode/<area>/report_only`.
- From 2.4.7, payment pages (storefront checkout and admin order create) run in restrict mode by default and their `script-src` has no `unsafe-inline`. Other pages default to report-only. An inline script on checkout that is not whitelisted is blocked there.
- Inline scripts and styles in templates should go through `Magento\Framework\View\Helper\SecureHtmlRenderer`, available in templates as `$secureRenderer`:
  - `renderTag('script', $attributes, $content, false)` for a `<script>` or `<style>` block
  - `renderEventListenerAsTag($event, $js, $selector)` instead of `onclick=` and similar attributes
  - `renderStyleAsTag($css, $selector)` instead of a `style=` attribute
- From 2.4.7, `Magento\Csp\Helper\CspNonceProvider::generateNonce()` gives a per-request nonce for a script tag.
- `etc/csp_whitelist.xml` adds allowed hosts or hashes: `<csp_whitelist><policies><policy id="script-src"><values><value id="..." type="host">https://example.com</value></values></policy></policies></csp_whitelist>`. A hash entry uses `type="hash" algorithm="sha256"` with `base64_encode(hash('sha256', $content, true))` as text.

What to flag:
- A raw `<script>` with inline code, or an `on*=`/`style=` attribute, in a template that can render on checkout or other restricted pages.
- A broad host whitelist (a whole CDN or `*`) where a single host or hash would do.
- Hyvä templates: they use Hyvä's own CSP helper (`$hyvaCsp->registerInlineScript()` after each inline script); see the frontend skill's `hyva-alpine.md`.

## Sources (checked 2026-12-08)

- https://developer.adobe.com/commerce/php/development/security/cross-site-scripting
- https://developer.adobe.com/commerce/php/development/security/content-security-policies
