# Magento XML files, locations and schemas

Load this when reviewing any Magento XML file, to confirm its location, root element and schema, and to know what the MCP checks for it.

The URNs below are the ones the MCP's XML analyzer checks (`src/analyzers/xml/magento-xml.ts`). The XSD validation step resolves them to the real files under `vendor/magento`, so a wrong URN or a structure the XSD rejects shows up as an `[xmllint]` finding.

## Module `etc/` files

| File | Where | Root | Schema URN |
|------|-------|------|------------|
| `module.xml` | `etc/` | `config` | `urn:magento:framework:Module/etc/module.xsd` |
| `di.xml` | `etc/` or `etc/<area>/` | `config` | `urn:magento:framework:ObjectManager/etc/config.xsd` |
| `events.xml` | `etc/` or `etc/<area>/` | `config` | `urn:magento:framework:Event/etc/events.xsd` |
| `routes.xml` | `etc/frontend/` or `etc/adminhtml/` | `config` | `urn:magento:framework:App/etc/routes.xsd` |
| `webapi.xml` | `etc/` | `routes` | `urn:magento:module:Magento_Webapi:etc/webapi.xsd` |
| `acl.xml` | `etc/` | `config` | `urn:magento:framework:Acl/etc/acl.xsd` |
| `system.xml` | `etc/adminhtml/` | `config` | `urn:magento:module:Magento_Config:etc/system_file.xsd` |
| `config.xml` | `etc/` | `config` | `urn:magento:module:Magento_Store:etc/config.xsd` |
| `menu.xml` | `etc/adminhtml/` | `config` | `urn:magento:module:Magento_Backend:etc/menu.xsd` |
| `crontab.xml` | `etc/` | `config` | `urn:magento:module:Magento_Cron:etc/crontab.xsd` |
| `cron_groups.xml` | `etc/` | `config` | `urn:magento:module:Magento_Cron:etc/cron_groups.xsd` |
| `db_schema.xml` | `etc/` | `schema` | `urn:magento:framework:Setup/Declaration/Schema/etc/schema.xsd` |
| `extension_attributes.xml` | `etc/` | `config` | `urn:magento:framework:Api/etc/extension_attributes.xsd` |
| `indexer.xml` | `etc/` | `config` | `urn:magento:framework:Indexer/etc/indexer.xsd` |
| `mview.xml` | `etc/` | `config` | `urn:magento:framework:Mview/etc/mview.xsd` |
| `communication.xml` | `etc/` | `config` | `urn:magento:framework:Communication/etc/communication.xsd` |
| `queue_consumer.xml` | `etc/` | `config` | `urn:magento:framework-message-queue:etc/consumer.xsd` |
| `queue_publisher.xml` | `etc/` | `config` | `urn:magento:framework-message-queue:etc/publisher.xsd` |
| `queue_topology.xml` | `etc/` | `config` | `urn:magento:framework-message-queue:etc/topology.xsd` |
| `queue.xml` | `etc/` | `config` | `urn:magento:framework-message-queue:etc/queue.xsd` (deprecated since 2.2; use the three `queue_*.xml` files) |
| `csp_whitelist.xml` | `etc/` | `csp_whitelist` | `urn:magento:module:Magento_Csp:etc/csp_whitelist.xsd` |
| `sections.xml` | `etc/frontend/` | `config` | `urn:magento:module:Magento_Customer:etc/sections.xsd` |
| `widget.xml` | `etc/` | `widgets` | `urn:magento:module:Magento_Widget:etc/widget.xsd` |
| `email_templates.xml` | `etc/` | `config` | `urn:magento:module:Magento_Email:etc/email_templates.xsd` |
| `catalog_attributes.xml` | `etc/` | `config` | `urn:magento:module:Magento_Catalog:etc/catalog_attributes.xsd` |
| `fieldset.xml` | `etc/` | `config` | `urn:magento:framework:DataObject/etc/fieldset.xsd` |

Area folders: `frontend`, `adminhtml`, `webapi_rest`, `webapi_soap`, `graphql`, `crontab`. Files directly in `etc/` are global.

## View files

| File | Where | Schema URN |
|------|-------|------------|
| Page layout | `view/<area>/layout/<handle>.xml` | `urn:magento:framework:View/Layout/etc/page_configuration.xsd` |
| Generic layout (AJAX or partial) | `view/<area>/layout/<handle>.xml` | `urn:magento:framework:View/Layout/etc/layout_generic.xsd` |
| UI component | `view/<area>/ui_component/<name>.xml` (root `form`, `listing`, ...) | `urn:magento:module:Magento_Ui:etc/ui_configuration.xsd` |
| Theme `view.xml` | theme `etc/view.xml` | `urn:magento:framework:Config/etc/view.xsd` |
| `theme.xml` | theme root | `urn:magento:framework:Config/etc/theme.xsd` |

## What the MCP checks automatically

- Parses the XML (never as plain text), detects the file type from name and location, and checks root element and URN.
- Validates against the XSD (xmllint, or PHP ext-dom when xmllint is missing) inside `review_path` and `review_git_diff`.
- Cross-file: classes and methods named in XML exist; plugins on final classes, final or non-public methods; conflicting preferences; duplicate route `frontName`s; observers and plugins with the same name; ACL resources used but not defined; `db_schema.xml` without a whitelist; layout templates and JS components that do not resolve.

## What still needs a human read

- Area scope: a plugin or observer in global `etc/` that only matters for one area (move it to `etc/<area>/`).
- `sortOrder` intent between plugins on the same method.
- Layout: `cacheable="false"` on blocks of cacheable pages (see the performance skill), `remove="true"` on blocks other modules depend on.
- `system.xml`: `showInDefault/showInWebsite/showInStore` match how the value is read (`ScopeInterface`), and secrets use `backend_model` `Magento\Config\Model\Config\Backend\Encrypted` with `type="obscure"`.
- Plugin rules in detail: see the architecture skill's `di-and-plugins.md`.

## Sources (checked 2026-12-08)

- https://developer.adobe.com/commerce/php/architecture/modules/areas
- https://developer.adobe.com/commerce/php/development/components/message-queues/migration
- https://developer.adobe.com/commerce/php/development/components/add-attributes
- https://developer.adobe.com/commerce/php/development/components/declarative-schema/configuration
