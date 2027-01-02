# JainToyss: functional test report and feature roadmap

Production: https://jaintoyss.vercel.app/ · Admin: `/admin` · Account: `/account`

## What was checked

Testing combined the production Firebase backend, the Vercel admin portal, the updated production build in local preview, synthetic customer/admin accounts and the existing automated suite. A post-deployment smoke check covers the new account routes. Temporary customer data, orders, wishlists and catalog fixtures are removed after testing. Real shop inventory and customer accounts are not used as test fixtures.

| Area | Result and evidence |
| --- | --- |
| Build and automated tests | Production TypeScript/Vite build succeeds; 27 tests pass across registration recovery, verification feedback, order formatting, stock transitions/cancellation, Gujju Bro catalog filtering/English replies/age boundaries, profile validation and site validation. |
| Sign-in and access | Synthetic customer and verified admin logins work. Administrator actions require the admin claim. Both sessions sign out successfully. |
| Profiles | Name, phone, address, city and PIN save successfully and appear in checkout. An early-loading edit race was found; fields now remain disabled until saved details load. |
| My Orders | Only the signed-in customer's orders appear, newest first. Pending, Confirmed, Processing and Delivered states are displayed. Admin changes arrive live, and status persists after reload. Pagination was exercised with 21 customer orders: the first 20 load initially and Load older orders reveals the remaining order. |
| Order privacy | Owner-filtered history queries succeed. Unfiltered customer queries, other-owner queries and other-owner document reads are rejected. Anonymous reads are rejected. |
| Wishlist | Storefront hearts, profile cards, removal, account count, persistence after reload and product-dialog links work. Signed-in entries are stored privately in Firestore. Guests use browser storage; existing browser favourites can be imported explicitly. |
| Wishlist privacy | Owner writes/reads succeed. Another account, including an administrator, cannot read the customer's private wishlist. Cross-owner writes, duplicates and unexpected top-level fields are rejected. |
| Catalog | Text search, category filtering, empty age-filter results and ascending/descending price sorting work. Sold-out products cannot be added. |
| Cart | Add, increase, decrease/remove and calculated totals work. A product with two available units stays capped at two. Two units at ₹123 produce ₹246. |
| Checkout | Pending order is saved before WhatsApp opens. Draft includes order ID, product/quantity, total and saved customer details. The target is +91 7488301557. No test message is sent and no payment is made. |
| Admin fulfilment | Confirm deducts stock once. Processing/Delivered do not deduct again. Transaction tests cover repeated/concurrent confirmations, competing orders and insufficient stock without partial updates. |
| Inventory | A temporary product's stock can be edited and reflected in the shop. Product edits detect stock changes that occur while the form is open. |
| Layout | Desktop account screens and 375px mobile order cards/wishlist show no horizontal overflow. Mobile admin navigation opens and switches sections. This is a spot check, not an exhaustive device/browser matrix. |
| Contact and policies | Phone, contact email, map address and WhatsApp links point to the configured business details. Delivery/returns modal opens. Its accessible dialog name was corrected. |
| Gujju Bro | Catalog-based shopping chat supports budget/age/type filters, product links, account help, published policies and WhatsApp handoff. No external AI service is used, and sample/out-of-stock products are labelled honestly. |
| Gujju Bro budget/age recheck | Seven live-catalog cases passed: learning toys under ₹1000 at age 3 → Wonder Blocks Set ₹899; the same at age 2 → no match; wooden toys under ₹700 at age 2 → Little Rainbow Stacker ₹649; at age 4 → no match; soft toys under ₹700 at age 2 → Cuddle Bunny ₹599; under ₹500 → no soft-toy match; general budget ₹500 → Baby’s First Friend ₹499. These catalog checks include SAMPLE listings. Greeting remains Hinglish; conversation is English. |

## Cancellation release checks

Customer/admin cancellation was tested against the production rules, including pending orders without stock changes, concurrent repeated cancellation, confirmation-versus-cancellation races, fabricated stock quantities, other-owner access, processing/delivered cutoffs and a 10-product restoration. UI smoke checks cover the customer and admin portals. Temporary cancellation receipts are removed with the test fixtures.

## Current limits and launch work

- The catalog includes SAMPLE listings; stock may be changed by the shop administrator. Add actual products, photos, descriptions and quantities before accepting real orders.
- Payment remains coordinated on WhatsApp. A saved request or fulfilment status is not proof of payment, and the website does not receive WhatsApp send/payment callbacks.
- Pending requests do not reserve stock. Requests that were saved but never sent on WhatsApp can remain pending; admins should match the order ID to a conversation before confirming.
- Delivery/returns text currently asks customers to discuss terms on WhatsApp. Set the shop's actual service areas, charges, delivery estimates and return terms.
- The Firebase bundle still triggers Vite's 500kB chunk-size warning. This does not fail the build; loading performance can be improved.
- Real inbox delivery was not freshly tested with these synthetic accounts. Verification/reset handling has automated coverage and was exercised with a real inbox earlier in the project. Delivery is never inferred solely from Firebase accepting a request.
- No real payment settlement, courier delivery, load test, complete accessibility audit or full browser/device matrix is claimed.

## Prioritized future-feature backlog

This is a practical roadmap, not a promise that every item is scheduled. My Orders, status tracking, account-based wishlists and confirmation-driven stock deduction are already implemented.

### Priority 1: order operations and launch readiness

1. Cancellation with a reason and exactly-once stock restoration is implemented. Formal rejection/returns workflows remain a future extension.
2. Expiry/archive for abandoned pending requests, plus an admin action for orders received directly on WhatsApp or in the shop.
3. Separate payment state: unpaid, awaiting verification, paid, partially refunded and refunded, with an admin audit trail.
4. Optional online payment flow with server-verified callbacks, idempotent processing and payment/order reconciliation.
5. Shipping/service-area and PIN-code checks, delivery charges, minimum order rules and estimated delivery windows.
6. Stock movement ledger, low-stock alerts, reorder thresholds and supplier purchase records.
7. Receipt/invoice download and an export for bookkeeping; document fields/tax treatment configured for the business.
8. Published privacy, shipping, cancellation and returns policies, plus customer consent where needed.

### Priority 2: customer experience and merchandising

9. Product variants: size, colour and SKU with stock per variant.
10. Multiple product photos, zoom, short product videos and richer toy specifications/safety information.
11. Multiple saved addresses, default address selection and explicit delivery-detail validation at checkout.
12. Reorder, customer cancellation requests and returns/refund requests with status history.
13. Shipment tracking number, courier link, delivery estimates and delivery confirmation.
14. Transactional order/status notifications by email and optional WhatsApp integration, with opt-in and delivery/error tracking.
15. Coupons, bundles, gift wrapping and gift messages with clearly calculated totals.
16. Reviews from verified purchases, moderation and customer Q&A.
17. Better discovery: price range, brand/material filters, search suggestions, recommendations and back-in-stock subscriptions.
18. Shareable wishlist links with an explicit privacy choice; reminders only with customer permission.
19. Hindi/English language selection and accessibility improvements backed by keyboard/screen-reader testing.
20. Cross-device shopping cart sync and a clear cart-to-order/reorder experience.

### Priority 3: administration, reliability and growth

21. Admin sales dashboard, order conversion reports, product performance and inventory valuation.
22. Full order pagination/date filters, bulk actions, CSV import/export and bulk product updates.
23. Staff roles with limited permissions, administrator MFA and audit logs for stock, content, refunds and status changes.
24. Server-side order/fulfilment enforcement and abuse controls, rate limiting and App Check appropriate to the deployed clients.
25. Error monitoring, operational alerts, backups/restore drills and a separate staging/test environment.
26. Automated browser and Firestore rules tests in CI, covering multiple users, mobile layouts and concurrency.
27. Route-level code splitting, smaller image payloads and measured performance budgets.
28. Stable product URLs with indexable metadata, structured product data, sitemap and search indexing controls.
29. Branded transactional email configuration and monitoring for verification/reset delivery problems.
30. Optional installable PWA, offline catalog browsing and carefully scoped opt-in notifications.

Cancellation/stock restoration is implemented. Further roadmap work is paused at the user's request; no online payments, expiry, shipping charges, invoice, refund or gift-wrap features are being added in this release.
