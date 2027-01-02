# JainToyss functional audit and requested refinements

## Verified

- Production build passes; all 27 automated tests pass.
- Live customer sign-in, incorrect-password feedback, private profile save/reload, PIN validation and account wishlist updates.
- Live order history pagination with 21 orders; admin status changes appear in the customer portal.
- Cart quantity limit and calculated totals; WhatsApp draft includes the saved customer name, phone, address, city, PIN and order ID. No message or payment was sent.
- Admin confirmation, processing and cancellation; customer confirmed-order cancellation; restoration of exactly the deducted quantities.
- Production security/transaction checks: cross-account access, anonymous access, forged pricing/status/stock, concurrent confirmations/cancellations, insufficient stock and ten-product orders.
- Admin temporary-product edits, price validation and homepage draft/discard. Editor sections load without publishing test content.
- Responsive browser check at 375 x 812 and 375 x 430: chat header, close control and input stay inside the viewport; no horizontal page overflow. The short viewport approximates reduced keyboard space; it is not a physical iOS/Android keyboard test.
- Product detail Add to cart and wishlist save/remove work with a temporary stocked product; chatbot Add to bag updates the cart.
- Chat hides while cart/product/account dialogs are open and returns after closing them.

## Changes in this release

- Admin account menus omit personal orders, shopping bag and wishlist links, while retaining Store dashboard. Customer navigation remains available.
- Image pickers use device upload and the existing image library; the editable URL field is removed. A real file upload on Firebase Hosting produced an optimized WebP preview. Existing images remain supported.
- Product cards have a visible Add to cart button; product details include an explicit wishlist button.
- About mentions that the Patna shop was established in 1996.
- Mobile chat follows the visual viewport, including resize/scroll updates; opening it avoids automatic keyboard focus. Chat scrolling stays within the message list.

## Limits

Real inbox delivery was not repeated in this audit. No real payment, courier booking, load test or exhaustive cross-browser/device test was performed. WhatsApp payments and delivery arrangements remain manual. SAMPLE products should be replaced with real product details before selling them. Firebase vendor bundle still produces a non-blocking size warning. The larger future-feature roadmap remains paused.

## Release state

Firebase Hosting deployed successfully and the live mobile page was rechecked. Admin account navigation shows My profile and Store dashboard, with no personal shopping links. Temporary products, orders, cancellation receipts, account wishlists, profiles, authentication accounts and the unused upload were removed; existing catalog/media were preserved.

Implementation commit: 2a027e2. After switching hotspots, both pending commits were pushed to GitHub main and Vercel production deployment dpl_9ZAvBBCiUNfS3CTE4EJVs7kzh5NK reached READY. The public https://jaintoyss.vercel.app/ URL serves the same application bundle as Firebase Hosting. Homepage, /admin and /account returned HTTP 200 with the latest bundle. Live mobile checks at 375 x 812 confirmed chat/input fit, no horizontal page overflow and no automatic input focus on opening. About shows Established in 1996 and all six product cards expose cart/wishlist actions. Firebase live URL: https://jaintoys-sunshine9693.web.app/.
