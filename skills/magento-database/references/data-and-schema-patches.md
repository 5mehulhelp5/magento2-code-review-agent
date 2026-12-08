# Data and schema patches

Load this when a review covers files under `Setup/Patch/Data/` or `Setup/Patch/Schema/`.

## Rules

- Data patch: implements `Magento\Framework\Setup\Patch\DataPatchInterface`, lives in `Setup/Patch/Data/<Name>.php`.
- Schema patch: implements `Magento\Framework\Setup\Patch\SchemaPatchInterface`, lives in `Setup/Patch/Schema/<Name>.php`. Use it only for what `db_schema.xml` cannot express.
- Methods: `apply()` does the work; `public static getDependencies()` returns the patch classes that must run first; `getAliases()` returns former class names so a renamed patch is not run again.
- A patch runs once. Applied patches are recorded in the `patch_list` table, and `setup:upgrade` runs only those not yet applied. (Declarative schema, by contrast, is compared on every upgrade.)
- `Magento\Framework\Setup\Patch\PatchRevertableInterface` adds `revert()`, used when the module is uninstalled. Implement it only when the patch's changes can and should be undone.
- `Magento\Framework\Setup\Patch\PatchVersionInterface` is optional and only meant for converting old versioned scripts: the patch is skipped when the module's database version is already at or above the given version.

## What to flag

- A patch that is not idempotent, such as an insert with no existence check. It runs once per database, but a failed partial run or a copied database can hit it again.
- Missing `getDependencies()` when the patch needs data or attributes created by another patch (without it, the order between patches is not guaranteed).
- A class renamed without its old name in `getAliases()`: the patch runs a second time.
- Heavy work in a patch (loading every product, reindexing) that makes `setup:upgrade` slow or time out in deployment; batch it.
- Direct SQL in a data patch where a repository or setup helper exists, or SQL built from strings.
- Store-specific values (store ids, website codes, URLs) hard-coded in a patch that ships to many environments.

## Sources (checked 2026-12-08)

- https://developer.adobe.com/commerce/php/development/components/declarative-schema/patches
