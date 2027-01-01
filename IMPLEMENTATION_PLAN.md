# JainToyss implementation phases

The feature table was discussed for phased implementation. The user subsequently paused the remaining table work, then separately requested the Gujju Bro shopping chatbot. The active release contains cancellation and this catalog-based shopping guide. No other phases are being started; the remaining items below are reference backlog rather than active scope.

| Phase | Scope | Business inputs |
| --- | --- | --- |
| 1 — cancellation | Customer/admin cancellation, reason and timestamps, once-only restoration of deducted stock, cancellation visibility and private stock-return receipts | Customer self-cancellation before Processing; administrators can cancel Processing; Delivered uses a future returns flow |
| 2 — order operations and payment | Abandoned request expiry, manual order entry, separate payment status, verified online payments, shipping/PIN rules, inventory movements, invoices and complete shop policies | Pending-order expiry period; payment methods/gateway; service area and shipping charges; invoice/business/tax details; actual return/cancellation policy |
| 3 — catalog | Product variants and stock per SKU, multiple photos, zoom/video, richer specifications and safety information | Actual product/variant data, media and product safety information |
| 4 — customer fulfilment | Multiple addresses, reorder, returns/refund requests, courier tracking and order notifications | Return eligibility/window, courier workflow and notification channels |
| 5 — merchandising | Coupons, bundles, gift wrap/messages and moderated verified-purchase reviews | Discount rules, bundle/packing prices and moderation policy |

Implementation does not authorize invented charges, payment credentials, refund promises or tax treatment. Online payment integration requires owner-controlled provider setup; secret credentials belong in the deployment's protected configuration, never in this repository.

## Phase 1 behavior

- Customers can cancel their own Pending and Confirmed orders with a reason.
- Administrators can cancel Pending, Confirmed and Processing orders.
- Delivered and already-cancelled orders cannot be cancelled again through the UI. Repeated requests for an already-cancelled order are idempotent.
- Pending cancellations do not change inventory. Previously deducted quantities are restored atomically with cancellation.
- Immutable `stockReturns/{orderId}` records bind the order, actor, quantities and timestamp. A customer product update is permitted only as the exact restoration for their own confirmed order in the same transaction.
- Cancelled orders retain their original products, prices, customer snapshot and confirmation history. No automatic payment refund is issued.
- Missing catalog records or inventory overflow stop the entire cancellation; administrators must correct the catalog first. No partial restoration is recorded as successful.

## Decisions required only if future work is resumed

1. Which online payment gateway and payment methods should the shop support?
2. After how many hours should an unsent/unconfirmed pending request expire?
3. What delivery areas/PINs, charges, free-shipping threshold and delivery estimates apply?
4. What invoice business name, address and applicable tax details should appear?
5. What are the shop's actual cancellation/return/refund terms, and who approves a return?
6. What gift-wrap prices, coupon rules and notification channels should be used?

The detailed backlog remains in [QA_AND_ROADMAP.md](QA_AND_ROADMAP.md).
