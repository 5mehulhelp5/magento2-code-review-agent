# Declarative schema (db_schema.xml)

Load this when a review covers `etc/db_schema.xml`, `etc/db_schema_whitelist.json`, table or column changes, or old `InstallSchema`/`UpgradeSchema` scripts.

## Structure

`<schema>` holds `<table>` nodes; each table holds `<column>`, `<constraint>` and `<index>` nodes. Schema URN: `urn:magento:framework:Setup/Declaration/Schema/etc/schema.xsd`.

- `table`: `name`, `resource` (`default`, `checkout` or `sales`), `engine` (`innodb` or `memory`), `comment`, `onCreate`.
- `column`: `xsi:type`, `name`, `nullable`, `default`, `identity`, `unsigned`, `length`, `padding`, `precision`, `scale`, `comment`, `onCreate`, `disabled`.
  Column types: `blob`, `boolean`, `date`, `datetime`, `decimal`, `float`, `int`, `json`, `real`, `smallint`, `text`, `timestamp`, `varbinary`, `varchar`.
- `constraint`: `xsi:type` `primary`, `unique` or `foreign`, plus `referenceId` and `disabled`. A foreign key also takes `table`, `column`, `referenceTable`, `referenceColumn`, `onDelete`.
  `onDelete` is `CASCADE`, `SET NULL` or `NO ACTION`. `ON UPDATE` is not supported.
- `index`: `referenceId`, `indexType` (`btree`, `fulltext` or `hash`).

## Whitelist

`etc/db_schema_whitelist.json` records what the module's declarative schema has created, so that removals are safe. Generate it with:

```bash
bin/magento setup:db-declaration:generate-whitelist --module-name=Vendor_Module
```

Without `--module-name` (or with `all`) it covers every module. It cannot be generated on an installation that uses a table prefix. Regenerate it in every release that changes `db_schema.xml`.

It must be up to date when you:
- add a table or column;
- drop a column or foreign key (it must already be listed, or the drop does not happen);
- rename a table or column (it then lists both names);
- drop a table: leave the table in the whitelist, or it will not be dropped.

## Renames

- Table: declare the new table with `onCreate="migrateDataFromAnotherTable(old_table)"` and remove the old declaration. `RENAME TABLE` is not supported.
- Column: remove the old column and declare the new one with `onCreate="migrateDataFrom(old_column)"`. Renaming a column and moving data from another table in one step is not supported.

## Useful commands

- `bin/magento setup:upgrade --dry-run=1`: writes the DDL it would run to `var/log/dry-run-installation.log` without changing the database. Ask for this output when a schema change is risky.
- `bin/magento setup:upgrade --safe-mode=1` backs up data before a destructive change (used before disabling a module); `--data-restore=1` restores it when the module is enabled again.
- `bin/magento setup:install|setup:upgrade --convert-old-scripts=1` converts old install/upgrade schema scripts. Do not run it in production mode. Old data scripts are not converted.

## What to flag

- `db_schema.xml` changed but `db_schema_whitelist.json` missing or not regenerated (the cross-file checks report a missing whitelist).
- A column or table removed from `db_schema.xml` that is not in the whitelist: the drop silently does nothing.
- New `Setup/InstallSchema.php` or `Setup/UpgradeSchema.php` in a module that targets 2.4: use `db_schema.xml` plus patches.
- A foreign key without an index on the referencing column, or a table with no primary key.
- `text`/`blob` columns used in filters or joins; `varchar` with a `length` is usually what is needed.
- `onDelete="CASCADE"` on a link to orders, invoices or customers where deleting the parent should not silently delete history.

## Sources (checked 2026-12-08)

- https://developer.adobe.com/commerce/php/development/components/declarative-schema/configuration
- https://developer.adobe.com/commerce/php/development/components/declarative-schema/migration-scripts
