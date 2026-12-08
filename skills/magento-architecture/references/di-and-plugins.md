# Dependency injection, plugins, observers

Load this when a review touches constructors, `di.xml`, factories, proxies, plugins (interceptors) or observers.

## Dependency injection

- Every required and optional dependency comes in through the constructor. `di.xml` decides which implementation is injected for an interface.
- Application classes must not depend on the ObjectManager. The only accepted places are custom factories with real creation logic and integration test setup. Report direct `ObjectManager::getInstance()` in business code as a finding; in a factory or a test, it is fine.
- Injectable objects (services, repositories) are built by the object manager from the `di.xml` configuration. Newable objects (models that need an id or runtime data, such as a product) are created through a factory, never injected directly.
- Factories, proxies and interceptors are generated code (`bin/magento setup:di:compile` generates them ahead of time). The factory for class `X` is `XFactory` and its `create(array $data)` returns a new `X`. The proxy for `X` is `X\Proxy`. Write a factory by hand only when creation needs custom logic.
- Use a proxy for an expensive dependency that the class does not always use. Wire it in `di.xml` with `<argument name="..." xsi:type="object">X\Proxy</argument>`; the class itself still type-hints `X`.
- Method injection is only for values that cannot be constructor-injected, passed as method parameters.

What to flag:
- Business logic that calls the ObjectManager directly.
- A newable model injected as a shared service (stale state across calls).
- A heavy dependency (for example one that opens connections in its constructor) on a hot path where a proxy would avoid the cost.
- A `preference` for a core interface where a plugin would do. A preference replaces the class for every caller, and two modules that prefer the same type conflict; only one wins.

## Plugins (interceptors)

A plugin cannot intercept:
- `final` methods or `final` classes
- non-public methods
- static methods
- `__construct` and `__destruct`
- virtual types
- objects created before `Magento\Framework\Interception` is bootstrapped
- objects that implement `Magento\Framework\ObjectManager\NoninterceptableInterface`

A plugin declared on any of these never runs. Report it as a defect, not a style point.

Method rules:
- `before<Method>(subject, ...args)`: returns an array of changed arguments, or `null` to keep them.
- `after<Method>(subject, result, ...args)`: must return the (possibly changed) result. If the original returns `void`, the result is `null`. Optional original arguments must stay optional in the plugin signature.
- `around<Method>(subject, callable $proceed, ...args)`: must call `$proceed` with the arguments unless it intends to stop the chain. Not calling it skips every later plugin and the original method. Argument defaults and types must match the original.
- Adobe discourages around plugins: they lengthen stack traces and cost performance. Prefer before/after; use around only when the chain must be stopped or the call wrapped (for example a transaction or lock).

Order:
- Lower `sortOrder` runs first for before and around. After methods run once the inner chain finishes, in the same sort order.
- Equal or missing `sortOrder` falls back to module load order (`sequence` in `module.xml`, then `app/etc/config.php`). Do not rely on that for correctness.

Declaration in `di.xml`: `<type name="Target\Class"><plugin name="unique_name" type="Vendor\Module\Plugin\X" sortOrder="10" disabled="false"/></type>`. `name` and `type` are required. A plugin is switched off by redeclaring the same plugin name on the same type with `disabled="true"`, optionally in an area-specific `di.xml`.

## Areas

Area codes: `global` (plain `etc/`), `frontend`, `adminhtml`, `webapi_rest`, `webapi_soap`, `graphql`, `crontab`. Put plugins, observers and preferences in the narrowest area that needs them. Adobe's extension guidance says registering everything in the global area is not recommended, and global events should be rare.

## Observers

- Declared in `events.xml` (area-specific when possible). Keep observers small; move logic into a service.
- Observers that do slow work (remote calls, large saves) on frequent events such as save or load hurt every request that fires them. Prefer a message queue for that work.

## Sources (checked 2026-12-08)

- https://developer.adobe.com/commerce/php/development/components/dependency-injection
- https://developer.adobe.com/commerce/php/development/components/factories/
- https://developer.adobe.com/commerce/php/development/components/proxies
- https://developer.adobe.com/commerce/php/development/components/plugins
- https://developer.adobe.com/commerce/php/architecture/modules/areas
- https://developer.adobe.com/commerce/php/best-practices/extensions/security
