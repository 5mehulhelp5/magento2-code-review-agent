# GraphQL schema and resolvers

Load this when a review covers `etc/schema.graphqls`, resolver classes or GraphQL performance and errors.

## Schema

- Each module adds or extends schema in its own `etc/schema.graphqls`.
- Fields are bound to code with `@resolver(class: "Vendor\\Module\\Model\\Resolver\\Name")` and documented with `@doc(description: "...")`.
- Cache: `@cache(cacheIdentity: "Vendor\\Module\\Model\\Resolver\\Name\\Identity")`. A query without a cache identity is not cached; `@cache(cacheable: false)` disables caching of another module's query.

## Resolvers

- `Magento\Framework\GraphQl\Query\ResolverInterface`: resolves one field at a time.
- `Magento\Framework\GraphQl\Query\Resolver\BatchResolverInterface`: resolves the same field for many parents in one call. Adobe recommends it for queries because it avoids repeated work.
- `Magento\Framework\GraphQl\Query\Resolver\BatchServiceContractResolverInterface`: batches like the above and hands the work to a batch service contract (`getServiceContract()`, `convertToServiceArgument()`, `convertFromServiceResult()`).
- `resolve(Field $field, $context, ResolveInfo $info, array $value = null, array $args = null)`: `$context` (`ContextInterface`) is shared by all resolvers in the request; `$args` holds the field's input arguments.
- To defer work, return a `Magento\Framework\GraphQl\Query\Resolver\Value` created with `ValueFactory`.

## Errors

Throw the GraphQL exceptions from `Magento\Framework\GraphQl\Exception\`:

| Exception | Category | Use when |
|-----------|----------|----------|
| `GraphQlInputException` | `graphql-input` | input is invalid |
| `GraphQlAuthenticationException` | `graphql-authentication` | the caller is not authenticated |
| `GraphQlAuthorizationException` | `graphql-authorization` | the caller may not access the data |
| `GraphQlNoSuchEntityException` | `graphql-no-such-entity` | the requested entity does not exist |
| `GraphQlAlreadyExistsException` | `graphql-already-exists` | the data already exists |

Other exceptions are masked as an internal server error and written to `exception.log`. Exceptions implementing `GraphQL\Error\ClientAware` reach the client; do not mark broad exception types as client-aware, or internal details leak.

## What to flag

- A resolver for a list field that loads one entity per parent (N+1). Use a batch resolver or collect ids first.
- A resolver that returns customer data without checking that the caller is that customer (authorization).
- Generic `\Exception` or `LocalizedException` thrown for bad input instead of `GraphQlInputException`.
- A read-only, customer-independent query with no `cacheIdentity`.
- Resolvers that call slow remote services on every request without caching.

## Sources (checked 2026-12-08)

- https://developer.adobe.com/commerce/webapi/graphql/develop
- https://developer.adobe.com/commerce/webapi/graphql/develop/resolvers
- https://developer.adobe.com/commerce/webapi/graphql/develop/exceptions
- https://developer.adobe.com/commerce/webapi/graphql/usage/caching
