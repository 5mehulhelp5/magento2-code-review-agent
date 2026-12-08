# MSI: salable quantity, reservations, source selection

Load this when a review covers stock checks, add-to-cart or order placement logic, inventory imports, or anything that reads or changes product quantity.

## Terms

- Source item quantity: the physical quantity at one source (warehouse, store).
- Stock: a group of sources linked to sales channels (websites).
- Reservation: an append-only record that holds quantity between order placement and shipment. Reservations are never updated, only added.
- Salable quantity, per stock: the sum over the stock's sources of (quantity minus out-of-stock threshold), plus the outstanding reservations, which are negative while orders are open.

So raw source quantity is never the salable quantity. Code that reads `qty` from a source item or legacy stock item to decide if a customer can buy is wrong under MSI.

## Reservation lifecycle

| Event | Reservation |
|-------|-------------|
| Order placed | negative, for the ordered quantity |
| Shipment created (physical items) | positive compensation; source quantity is deducted |
| Invoice created (virtual or downloadable) | positive compensation |
| Order fully or partly canceled | positive compensation |
| Credit memo | positive compensation |

A completed order's reservations add up to zero. Event types stored in the reservation metadata: `order_placed`, `order_canceled`, `order_place_failed`, `shipment_created`, `creditmemo_created`, `invoice_created`.

Housekeeping:
- Cron `inventory_cleanup_reservations` (daily by default) deletes reservation sets that add up to zero.
- Consumer `inventory.reservations.updateSalabilityStatus` must run continuously for reservations to work (on-premises and Adobe Commerce on Cloud).
- Consumer `inventory.reservations.cleanup` removes reservations for deleted products; required when "Synchronize with Catalog" is on.
- `bin/magento inventory:reservation:list-inconsistencies` (`-c` complete orders, `-i` incomplete orders, `-b` batch size, `-r` raw) finds mismatches; `bin/magento inventory:reservation:create-compensations` fixes them from the raw output.

## Services to use

- Sales events: `Magento\InventorySalesApi\Api\PlaceReservationsForSalesEventInterface` (not `AppendReservationsInterface` directly from business code).
- Checks: `GetProductSalableQtyInterface` (salable quantity for a SKU and stock), `IsProductSalableInterface`, `IsProductSalableForRequestedQtyInterface`.
- Matching REST routes: `GET /V1/inventory/get-product-salable-quantity/:sku/:stockId`, `/V1/inventory/is-product-salable/:sku/:stockId`, `/V1/inventory/are-products-salable/:skus[]/:stockId`, `/V1/inventory/is-product-salable-for-requested-qty/:sku/:stockId/:requestedQty`, `/V1/inventory/stock-resolver/:type/:code`.
- Reservations have no REST or SOAP API.

## Source selection

- Priority algorithm: walks the stock's sources in their configured order until the order is filled, skipping disabled sources.
- Distance algorithm: closest source to the shipping address, using Google Maps (API key, possible cost) or offline geocode data imported with `bin/magento inventory-geonames:import <country codes>`.
- For virtual and downloadable products, selection runs automatically at invoice time.

## What to flag

- Salability decided from source item quantity or the legacy stock item (`MAGENTO.MSI.LEGACY_STOCK_API` rule) instead of the salable-quantity services.
- Stock id hard-coded (for example `1`) instead of resolved for the current website through the stock resolver.
- Imports or integrations that set source quantity but ignore open reservations, overselling stock.
- Custom order flows (import, marketplace, ERP push) that create orders without placing reservations, or cancel without compensating.
- Bundle and configurable products checked only at parent level; salability depends on the children.
- Deployment that does not run the `inventory.reservations.updateSalabilityStatus` consumer.

## Sources (checked 2026-12-08)

- https://developer.adobe.com/commerce/php/development/framework/inventory-management/reservations
- https://experienceleague.adobe.com/en/docs/commerce-admin/inventory/basics/selection-reservations
- https://experienceleague.adobe.com/en/docs/commerce-admin/inventory/cli
- https://developer.adobe.com/commerce/webapi/rest/inventory/check-salable-quantity
