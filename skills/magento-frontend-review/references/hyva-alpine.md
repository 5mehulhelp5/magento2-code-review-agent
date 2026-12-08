# Hyvä themes: Alpine.js, Tailwind, CSP, compatibility modules

Load this when the evidence reports a Hyvä stack for the file or theme.

## Stack

- Hyvä drops Knockout, RequireJS and jQuery and uses Alpine.js and Tailwind CSS. It keeps Magento's layout XML, blocks, view models and `.phtml` templates.
- So on Hyvä pages, `data-mage-init`, `x-magento-init`, `require([...])`, jQuery and Knockout bindings do not work. Report them as defects in Hyvä templates. Never apply RequireJS or Knockout rules to Hyvä code.

## Luma fallback

- The Hyvä theme fallback module can render chosen routes with a Luma-based theme. On those routes Hyvä is not active, Tailwind and Alpine do not load, and RequireJS and the normal Luma assets do.
- It is configured in the admin under Hyvä Themes > Fallback theme (`hyva_theme_fallback/general/enable`, `theme_full_path`, `list_part_of_url`). The Hyvä Luma checkout module sets `checkout/index`, `paypal/express/review` and `paypal/express/saveShippingMethod` by default.
- Before flagging RequireJS or Knockout code in a Hyvä project, check whether it only renders on a fallback route. If so, review it with the Luma rules instead.

## Compatibility modules

- A third-party module with Luma templates needs a Hyvä compatibility module. It depends on `hyva-themes/magento2-compat-module-fallback` and registers itself in `etc/frontend/di.xml` by adding an `orig_module_map` item (`original_module`, `compat_module`) to the `compatModules` argument of `Hyva\CompatModuleFallback\Model\CompatModuleRegistry`.
- A template at the same path in the compatibility module replaces the original module's template without extra layout XML. Price renderer templates are the exception; they need layout XML.
- A theme overrides a compat template under the original module's name, for example `app/design/frontend/Vendor/theme/Orig_Module/templates/...`.

What to flag: a third-party frontend module with Luma-only templates (RequireJS, jQuery, Knockout) in a Hyvä store and no compatibility module.

## CSP-compatible Hyvä code

When the store uses Hyvä's CSP mode (Alpine CSP build):
- `x-data` names a registered component without parentheses: `x-data="initMyComponent"`, registered with `Alpine.data('initMyComponent', initMyComponent)` inside an `alpine:init` listener.
- Attributes can only read properties or reference methods. No expressions: `!open`, ternaries and assignments (`open = false`) move into methods, and methods are referenced without arguments (`@click="close"`; pass data through `data-*` attributes and read `event.target.dataset`).
- `x-model` is not supported; use `:value` with an `@input` handler.
- After every inline `</script>` call `$hyvaCsp->registerInlineScript()` with no HTML in between. `$hyvaCsp` exists in Hyvä (and Hyvä Admin) templates, not on Luma.
- Hyvä uses nonces on uncached pages and SHA-256 hashes on cached pages.

What to flag (only when the project uses Hyvä CSP): inline Alpine expressions, `x-model`, inline object literals in `x-data`, inline scripts with no `registerInlineScript()` call.

## Templates

Escaping rules are the same as Luma: use `$escaper` for every dynamic value (see `template-escaping.md`).

## Sources (checked 2026-12-08)

- https://docs.hyva.io/welcome/technical-vision.html
- https://docs.hyva.io/hyva-themes/building-your-theme/luma-theme-fallback.html
- https://docs.hyva.io/hyva-themes/compatibility-modules/technical-deep-dive.html
- https://docs.hyva.io/hyva-themes/writing-code/csp/csp-compatibility.html
- https://docs.hyva.io/hyva-themes/writing-code/csp/alpine-csp.html
