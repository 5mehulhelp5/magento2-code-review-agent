# Full page cache, cache tags, private content, GraphQL cache

Load this when a review touches layout XML, blocks, customer-specific output, cache tags, HTTP context, or GraphQL queries.

## Full page cache (public content)

- One block with `cacheable="false"` in a page's layout makes the whole page uncacheable. In `default.xml` it switches the cache off for every page of the store.
- Legitimate non-cacheable pages are rare: for example a payment return page, a debug page or an AJAX data source. A product, category or CMS page should never be.
- Cache entries are linked to entities through `Magento\Framework\DataObject\IdentityInterface::getIdentities()` (cache tags). Return tags only for entities that change in production, and keep the number of tags per entry small; storage performance depends on it.
- The cache key is the URL plus a hash of the HTTP context (customer group, store, currency, logged-in state and similar). Values added to the HTTP context must be shared by many visitors. A per-customer value creates one cached copy per customer and defeats the cache.

What to flag:
- `cacheable="false"` on a block in a layout that renders on catalog, CMS or home pages (critical for performance).
- A block on a cacheable page that prints customer, cart or session data directly (it gets cached and shown to other visitors).
- Blocks that render entity data but return no cache tags, so saves do not refresh the page.

## Private (customer-specific) content

- Luma stores render private data on the client: a `Magento\Customer\CustomerData\SectionSourceInterface` class returns the section data, it is registered in `di.xml` on `Magento\Customer\CustomerData\SectionPoolInterface` (argument `sectionSourceMap`), and JS reads it with `customerData.get('<section>')`.
- `etc/frontend/sections.xml` lists which POST/PUT actions invalidate which sections.
- The block property `$_isScopePrivate` is obsolete and does not work. Report any use of it.

What to flag:
- A new POST action that changes data shown in a section, with no `sections.xml` entry (customers see stale data until reload).
- Section sources that run heavy queries; they run on every section reload.

## GraphQL query cache

- Only queries sent with HTTP GET can be cached; POST queries and mutations are not.
- A query field is cached only when its schema declares `@cache(cacheIdentity: "Vendor\\Module\\Model\\Resolver\\...\\Identity")`. A query without a cache identity is not cached. `@cache(cacheable: false)` turns caching off for a query defined in another module.
- `cart`, `customer`, `customerOrders`, `customerDownloadableProducts`, `customerPaymentTokens` and `wishlist` are never cached.
- From 2.4.4 every GraphQL response carries `X-Magento-Cache-Id`; it works with Varnish or Fastly, not reliably with the built-in full page cache.

What to flag:
- A new read-only query with customer-independent data and no `cacheIdentity`.
- A cached query whose resolver output depends on the customer but whose identity class ignores that.

## Sources (checked 2026-12-08)

- https://developer.adobe.com/commerce/php/development/cache/page/public-content
- https://developer.adobe.com/commerce/php/development/cache/page/private-content
- https://developer.adobe.com/commerce/webapi/graphql/usage/caching
- https://developer.adobe.com/commerce/webapi/graphql/develop
