# REST and SOAP routes (webapi.xml)

Load this when a review covers `etc/webapi.xml`, service interfaces exposed as web APIs, or integrations that call them.

## webapi.xml

Root `<routes>`, URN `urn:magento:module:Magento_Webapi:etc/webapi.xsd`.

```xml
<route url="/V1/vendor-items/:itemId" method="GET">
    <service class="Vendor\Module\Api\ItemRepositoryInterface" method="getById"/>
    <resources>
        <resource ref="Vendor_Module::items"/>
    </resources>
</route>
```

- `method`: `GET`, `POST`, `PUT` or `DELETE`. `url` starts with a version (`/V1/...`); `:name` marks a path parameter.
- `service class` is the interface; `method` is the interface method.
- `resource ref`: `anonymous` (anyone), `self` (logged-in customer) or an ACL resource from `acl.xml`.
- `<data><parameter name="customerId" force="true">%customer_id%</parameter></data>` forces a parameter from the session. Other forced values can be added through `paramOverriders` on `Magento\Webapi\Controller\Rest\ParamsOverrider` in `di.xml`.
- Optional `secure="true"`: route works only over HTTPS. Optional `soapOperation`: overrides the SOAP operation name.

## Service interface rules

The web API builds requests and responses from docblocks, so they are part of the contract:
- Every exposed method, and every getter/setter of the data objects it uses, has `@param` and `@return` with full types.
- Object types are fully qualified class or interface names, even when a `use` statement exists; otherwise the web API throws.
- Arrays are written as `Type[]`, for example `@return \Vendor\Module\Api\Data\ItemInterface[]`.
- REST constructs only simple types and `*\Api\Data\*Interface` objects from a payload. Models and services are not built from input.
- A method argument named `item` breaks SOAP processing.

## Anonymous access

By default Commerce blocks guest calls to a set of catalog, CMS and store read APIs (**Stores > Configuration > Services > Magento Web API > Web API Security > Allow Anonymous Guest Access** = No). Checkout and add-to-cart endpoints stay open to guests.

## What to flag

- `anonymous` on a route that returns or changes customer, order, quote or admin data.
- `self` routes that take a customer id or cart id from input without a forced parameter.
- Routes whose ACL resource is not defined in `acl.xml`.
- `@param array` / `@return mixed` on exposed methods (unusable or unsafe schemas).
- `getList` routes that do not apply paging from the search criteria (unbounded responses).
- Write routes that are not idempotent where a client is expected to retry (for example `POST` that creates a duplicate on every retry). Recommend an idempotency key or a natural unique key.
- Outbound integration calls (the module calling a third party) with no timeout, no retry limit, or credentials in code or `config.xml`.

## Sources (checked 2026-12-08)

- https://developer.adobe.com/commerce/php/development/components/web-api/services
- https://developer.adobe.com/commerce/php/development/security/authorization/
- https://developer.adobe.com/commerce/webapi/rest/use-rest/anonymous-api-security
