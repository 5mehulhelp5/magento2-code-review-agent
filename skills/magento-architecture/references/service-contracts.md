# Service contracts, repositories, extension attributes

Load this when a review covers a module's public API: `Api/` interfaces, repositories, data interfaces, `extension_attributes.xml`, or code that other modules call.

## Service contracts

- A service contract is the set of PHP interfaces a module exposes. Data interfaces carry data; service interfaces hide the business logic from callers.
- Callers in other modules should depend on these interfaces, not on concrete models, resource models or collections.
- `@api` on a class or interface marks it as public API covered by backward compatibility. Changing the signature of an `@api` method (parameters, return type, removing it) is a breaking change for every caller.
- When the interface is exposed as a REST or SOAP route, its docblocks are part of the contract: see the API review skill's `rest-webapi.md`.

What to check:
- New public behaviour added to a concrete model instead of an interface that other modules can depend on.
- A repository `save()` that skips validation the admin form does, so API callers can store invalid data.
- `getList()` that loads everything and filters in PHP instead of applying the search criteria to the collection.
- Breaking changes to `@api` code. Adobe's backward compatibility policy asks for the opposite pattern: deprecate a method (`@deprecated`) instead of removing it, add a new method instead of new parameters on an existing public one, add a new interface instead of a new method on an existing interface, never change an argument type, and keep the `@api` tag when deprecating.

## Extension attributes

- Declared in the module's `etc/extension_attributes.xml`:

  ```xml
  <config xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
          xsi:noNamespaceSchemaLocation="urn:magento:framework:Api/etc/extension_attributes.xsd">
      <extension_attributes for="Magento\Catalog\Api\Data\ProductInterface">
          <attribute code="vendor_feature_flag" type="int"/>
      </extension_attributes>
  </config>
  ```

- `for` names the data interface being extended; `code` must be unique; `type` is a scalar (`int`, `string`, ...), a data interface, or either with `[]` for an array.
- Declaring the attribute only adds getters and setters to the generated extension interface. Loading and saving the value is the module's job. Adobe's pattern is after-plugins on the entity's repository `get`, `getList` and `save` methods that read and write the value through the module's own storage.

What to check:
- An extension attribute that is declared but never filled in `get`/`getList`, so API responses always return it empty.
- A value set in `afterGet` but not in `afterGetList` (lists and single loads disagree).
- `afterGetList` that loads the value one entity at a time (N+1 queries). Load the values for all ids in one query.
- Saving the value in `afterSave` without handling the case where the attribute is absent from the request.

## Sources (checked 2026-12-08)

- https://developer.adobe.com/commerce/php/development/components/service-contracts
- https://developer.adobe.com/commerce/php/development/components/add-attributes
- https://developer.adobe.com/commerce/php/development/components/web-api/services
- https://developer.adobe.com/commerce/contributor/guides/code-contributions/backward-compatibility-policy
