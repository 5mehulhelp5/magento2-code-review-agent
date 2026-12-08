# Test types, locations and fixtures

Load this when a review asks about test coverage or test quality, or when a module ships critical logic.

## Test types

| Type | Location | Tests |
|------|----------|-------|
| Unit | module `Test/Unit/` | one class in isolation; dependencies mocked; fastest |
| Integration | `dev/tests/integration`, module `Test/Integration/` | real application code and database, no browser |
| API functional | `dev/tests/api-functional` | REST, SOAP and GraphQL from the client's side |
| Static | `dev/tests/static` (`bin/magento dev:tests:run static`) | coding standard and static checks |
| Functional (MFTF) | module `Test/Mftf/` | browser tests written in XML |

## Integration test attributes (PHP 8+)

Attributes can be used alone or together with the older docblock annotations: `DataFixture`, `DataFixtureBeforeTransaction`, `DbIsolation`, `AppIsolation`, `AppArea`, `Config`, `Cache`, `IndexerDimensionMode`, `ComponentsDir`.

`DataFixture(string $type, array $data = [], ?string $as = null, ?string $scope = null, int $count = 1)`:
- `type` is a fixture class implementing `DataFixtureInterface` or `RevertibleDataFixtureInterface`.
- `as` names the result; read it in the test with `Magento\TestFramework\Fixture\DataFixtureStorageManager::getStorage()->get('alias')`.
- Database changes are reverted automatically. A fixture that also creates files or other side effects must be revertible and clean them up.

## What to check

- Critical logic (price, tax, stock, order state, payment callbacks, ACL checks) with no unit or integration test. The `MODULE.NO_TESTS` rule reports modules without tests; whether the existing tests cover the risky code needs reading.
- Unit tests that mock the class under test, or only assert that mocks were called, so they cannot fail when behaviour breaks.
- Tests depending on each other's data or on run order.
- Integration tests with fixtures created in code instead of `DataFixture`, with no cleanup.
- Missing edge cases: zero and negative quantities, multiple stores and websites, missing optional data, exceptions from dependencies.
- Line coverage alone is not proof of correctness. Report coverage numbers only if a coverage report was provided; this MCP does not run the test suite.

## Sources (checked 2026-12-08)

- https://developer.adobe.com/commerce/testing/guide
- https://developer.adobe.com/commerce/testing/guide/integration/attributes/
- https://developer.adobe.com/commerce/testing/guide/integration/attributes/data-fixture
