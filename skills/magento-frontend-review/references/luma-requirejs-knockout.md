# Luma-based themes: RequireJS, mixins, UI components

Load this when the evidence reports a Luma (or Luma-derived) stack for the file, or the page renders through Hyvä's Luma fallback (see `hyva-alpine.md`).

## Initialising JavaScript

- Declarative init is the recommended way:
  - `data-mage-init='{"Vendor_Module/js/component": {...}}'` on the element the component works on.
  - `<script type="text/x-magento-init">{"<selector>": {"Vendor_Module/js/component": {...}}}</script>` when there is no element to attach to or access to it is limited. The `"*"` selector runs the component once with no element.
- Adobe strongly recommends against inline JavaScript. Imperative `<script>require([...], function () {...})</script>` blocks can delay rendering and bypass reuse of existing components.

## Mixins

- Declared in a module's `requirejs-config.js` in the same area as the mixin (`view/frontend`, `view/adminhtml`, or `view/base` for both):

  ```js
  var config = {
      config: {
          mixins: {
              'Magento_Checkout/js/view/shipping': {
                  'Vendor_Module/js/view/shipping-mixin': true
              }
          }
      }
  };
  ```

- The mixin is an AMD module returning a function that receives the target and returns the changed target:
  - UI component: `return target.extend({...})`
  - jQuery widget: `$.widget('mage.name', target, {...}); return $.mage.name;`
  - Object: wrap methods with `mage/utils/wrapper` `wrapSuper`
  - Function: `return wrapper.wrap(target, function (original, ...) {...})`
- Setting the value to `false` disables a mixin declared elsewhere.
- Mixin files live under the module's `view/<area>/web/js`.

## What to flag

- Inline `<script>` with `require()` or business logic in templates (also a CSP problem on restricted pages).
- A mixin that overrides a method without calling `_super()` / the original, so core or other modules' behaviour is lost.
- `map` overrides of core files in `requirejs-config.js` where a mixin would do; a map replaces the file for every caller.
- Knockout templates (`.html`) that bind with `html:` on data that can contain user input (XSS); prefer `text:`.
- Private customer data rendered server-side in a cacheable block instead of through customer-data sections (see the performance skill's `caching.md`).
- Never report a RequireJS dependency as unused because one file does not reference it. Check `requirejs-config.js` `map`, `paths`, `shim` and `mixins`, layout XML, `x-magento-init` and `data-mage-init` in templates, and other modules first. The analyzer marks such cases "verify manually".

## Sources (checked 2026-12-08)

- https://developer.adobe.com/commerce/frontend-core/javascript/init
- https://developer.adobe.com/commerce/frontend-core/javascript/mixins
