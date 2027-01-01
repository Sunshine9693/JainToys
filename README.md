# JainToyss

A responsive toy shop inspired by the supplied reference. Built with React, TypeScript, Vite, Firebase Authentication and Cloud Firestore.

## Production

- Website: https://jaintoys-sunshine9693.web.app
- Vercel website: https://jaintoyss.vercel.app
- Vercel admin: https://jaintoyss.vercel.app/admin
- Admin dashboard: https://jaintoys-sunshine9693.web.app/admin (no public footer link).
- Firebase project: `jaintoys-sunshine9693`, owned through the signed-in `sanathesunshine9693@gmail.com` account.
- Admin login: `jaintoysswale@gmail.com`. This account has the admin custom claim. Use **My account → Forgot password** to choose your password, then sign in and verify the email using **Resend verification email**. Admin product management requires verified email.
- Contact: `jaintoysswale@gmail.com`, WhatsApp +91 7488301557.
- Address: Opp. Churi Market, Kadam Kuan, near Shivalaya Mandir, Patna–3, Bihar.
- Firestore: default database in `asia-south1`, Standard edition with free tier, deletion protection enabled.

The committed `.env.production` contains public Firebase web app identifiers only, enabling reproducible production builds. `.env.local`, OAuth tokens and service-account credentials are not committed. Google Analytics and paid Identity Platform upgrades are not enabled.

The Vercel project `jaintoyss` is connected to this GitHub repository. `vercel.json` configures the Vite build, SPA route fallback (including `/admin`) and security headers. Production Firebase client configuration is also saved in Vercel as public Config environment variables. Both hosting URLs use the same Firebase project, Authentication users, Firestore products, settings and media. Firebase authorized domains include the stable Vercel hostname. Users sign in separately on each hosting origin with the same account; browser sign-in persistence is not shared between domains. Future preview deployment hostnames must be added explicitly to Firebase authorized domains if verification-email return links are tested there.

The selected Vercel workspace is currently on the Hobby plan. Vercel restricts Hobby to personal, non-commercial use; commercial store use requires an appropriate paid plan. No paid upgrade was enabled during deployment. See https://vercel.com/pricing.

Six **SAMPLE** listings are included with zero stock for a populated preview. Replace them with real photos, descriptions, prices and stock in the admin portal before taking orders. Editing the badge removes the SAMPLE label.

Live Firestore checks passed: public catalog read; denied anonymous writes; denied unverified administrator writes; denied verified customer writes; allowed verified administrator create/delete; rejected invalid product data. Temporary validation accounts and documents were removed. Real inbox delivery and owner password setup require the owner's participation.

## Website management

Sign in at `/admin` with your verified administrator account. The dashboard manages products and stock; hero images and text; announcements; category cards and ordering; story content; contact details, map address and policies; section visibility; and website colours. The public footer has formal Shop, Customer Support and Contact Us columns and does not expose an admin link.

Website changes are edited as a draft and published with **Save & publish**. **Discard draft** reloads the current published version. Concurrent updates are detected by revision in a Firestore transaction. The latest 12 previous settings versions are available under Publish history; restoring creates a draft for review. Product changes take effect immediately and are separate from website history. Orders are saved in Firestore for admin fulfilment; payment and delivery arrangements remain coordinated on WhatsApp.

Upload JPG, PNG or WebP files (up to 15 MB) through any image picker or the image library. The browser resizes them to at most 1600 pixels and optimises them to WebP. Assets are stored as bounded image documents in Firestore, with lightweight library metadata in `mediaIndex`; this implementation does not require enabling a paid Cloud Storage bucket. Public settings reference immutable assets with `media:ID`. Images used by current products, settings, drafts or recent history cannot be deleted through the dashboard. Public visitors can read published settings and individual images; only verified administrators can write content or read the image library and version history. No customer credentials are stored in those documents.

### Order cancellation

Customers can cancel their own Pending and Confirmed orders from My Orders. Administrators can also cancel Processing orders. A reason is required; cancellation metadata and its original status remain attached to the order. Delivered orders use a separate future returns flow and cannot be cancelled here. Cancellation never automatically refunds a payment.

Pending cancellation does not change inventory. Confirmed/Processing cancellation restores the exact deducted quantities once in the same transaction. Immutable `stockReturns/{orderId}` receipts bind the actor and per-product quantities. Customer product updates are allowed only as validated, atomic restoration of their own confirmed order. Direct stock inflation, forged quantities, another customer's cancellation, repeated restoration and delivered-order cancellation are denied. A missing catalog record or stock overflow blocks the entire operation for administrator correction.

## Customer profiles

The account page at `/account` (also `/profile`) supports sign-in, password-reset requests, verification resend and refresh, editable full name, phone, delivery address, city and PIN. Names are managed in Firebase Authentication; delivery details are stored in `profiles/{uid}` with owner-only get/write access and no collection listing. Profile fields cannot grant administrator access. Passwords remain managed by Firebase Authentication and are never stored in profile documents. The shopping bag previews the signed-in customer's saved contact and delivery details and includes them automatically in the WhatsApp order draft. Profile loading failures must be retried before checkout so saved details are not silently omitted. Missing optional details can be added through the profile link. Saved delivery details do not place an order; checkout and payment remain coordinated on WhatsApp.

Customer account navigation includes **My Orders** (`/account?view=orders`) and **My Wishlist** (`/account?view=wishlist`). Orders are queried by the signed-in UID, newest first, with live status updates and 20-order increments for older history. Customers cannot query another UID or list all orders. Deploy `firestore.indexes.json` together with the rules before using this query; the `orders` index on UID and creation date must finish building.

Signed-in wishlists persist privately in `wishlists/{uid}` (up to 200 unique toy IDs), sync across devices and share the storefront heart controls. Guests continue saving toys in browser storage. An explicit **Import this browser’s saved toys** action preserves access to older browser favourites without automatically mixing them into another signed-in account. Wishlist cards support removal and link directly to the product dialog; unavailable/deleted toys can still be removed. Saved delivery details, wishlist entries and order statuses do not grant administrator access or confirm payment.

## Gujju Bro shopping guide

The storefront and account pages include a floating **Gujju Bro** chat panel. It is a catalog-based shopping guide: budget/range, age and toy-type filters are remembered within the current chat, with a reset action and quick suggestions. Responses use published product data and shop policies. Product cards link to the real product dialog; available, non-SAMPLE products can be added to the bag from the storefront chat, subject to the existing stock cap. Account pages link shoppers to My Orders/My Wishlist without exposing private order records in chat.

The guide keeps the greeting **Kem cho! Main Gujju Bro 👋** and uses English for the rest of its replies, prompts and suggestions. It understands budget/age requests in English and common Hinglish forms, including hyphenated ages such as `3-year-old`.

The guide does not use an external language-model API or transmit chat messages to a third-party AI service. Conversation state is kept in memory and clears on page navigation/reload. It does not confirm payments, invent discounts/availability, issue refunds or promise delivery times. Shop-specific questions can be handed off using the configured WhatsApp number.

## Run locally

Requires Node.js 20.19+ or 22.12+.

```sh
npm install
cp .env.example .env.local
npm run dev
```

Without Firebase configuration the shop displays a clearly labelled sample catalog. Account operations stay disabled; there are no fake accounts, local passwords or public admin bypasses. Cart and favourite product IDs are stored locally in the browser. Sample product photographs are illustrative and should be replaced with actual inventory photos before launch.

## Connect Firebase

1. Create a Firebase project and register a Web app in Project Settings. Copy the web config values into `.env.local` using the variable names in `.env.example`. These are Firebase client identifiers, not Admin SDK credentials. Restart the dev server after editing.
2. Enable **Authentication → Sign-in method → Email/Password**. Configure password policy and verification/reset email templates. Add localhost and your deployment domain under Authorized domains.
3. Create a **Cloud Firestore** database. Deploy the included rules before using the store. They allow public product reads and restrict catalog and site writes to verified administrators with the `admin: true` custom claim. Each signed-in customer may access only their own private profile. Verified customers can create validated pending orders and read individual orders they own; customers can query only their own orders, while unfiltered order listing and status updates require a verified administrator. All other collections are denied.
4. Register your own account in the site, open the verification email, then click **I've verified my email** in My account.
5. Grant your account the admin custom claim using the Firebase Admin SDK in a trusted server environment. Never ship service-account credentials or grant custom claims from frontend code. Example in a separate trusted Node environment with `firebase-admin` installed and Application Default Credentials configured:

```js
import { initializeApp, applicationDefault } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
initializeApp({ credential: applicationDefault() });
const user = await getAuth().getUserByEmail("YOUR_ADMIN_EMAIL");
await getAuth().setCustomUserClaims(user.uid, {
  ...user.customClaims,
  admin: true,
});
```

6. Sign out and back in to refresh the token. Open `/admin` directly or **Store dashboard** in My account. Add real products with HTTPS image URLs, stock, description, prices, age, category and optional badge. Add, edit and confirmed delete operations sync live to the shop.

Firebase Authentication manages password hashing and storage. The app never writes passwords to Firestore or browser storage. Verification emails are sent after registration. Verified email is required for the site's WhatsApp checkout and all admin writes. WhatsApp itself is an external service: its public number cannot be restricted to verified Firebase users.

## Verification email troubleshooting

Registration now keeps the created account accessible even if the profile update or verification-email request fails. Profile-update failures do not skip verification. Verification requests refresh the user session, include an authorised return URL, and display persistent request/error feedback in My account. Resend is limited to one attempt per minute in the browser; Firebase may impose additional limits. Inbox delivery is not inferred from an accepted request.

For an existing unverified account, sign in rather than registering again. Open My account, use Resend verification email, and review the resulting status. Check Inbox, Spam and Promotions for the default Firebase message containing “Verify your email” / “JainToys”. After following the email link, use “I've verified my email” to refresh the account. If Firebase accepts the request but mail still does not arrive, delivery must be investigated with the recipient mailbox or a separately configured transactional email service. Never mark customer emails verified manually as a delivery workaround.

## Orders and payments

Checkout saves a validated **pending** order in `orders/{id}` before opening WhatsApp with its order ID, product details, quantities, totals, saved customer contact/address and optional note. A request contains at most 10 different products. Prices and stock are read again in a transaction; security rules reject forged prices, quantities, totals, customer identities and customer status changes. Retrying the same pending checkout in the same browser resumes its order ID.

In **Admin → Orders & fulfilment**, match the request ID to the WhatsApp conversation and check payment/delivery arrangements. **Confirm order → Confirm & deduct stock** updates all product quantities and the order atomically. Confirmation fails entirely if any item is missing or has insufficient stock. Concurrent and repeated confirmations cannot deduct twice or oversell. Progress through **Confirmed → Processing → Delivered**; later transitions never deduct stock again. Product editors detect concurrent stock changes before saving. Latest 100 requests are shown with status/search filters.

A saved request does not prove that the customer sent a WhatsApp message or paid. Pending orders do not reserve stock. The site does not charge cards, confirm payments or receive a WhatsApp payment callback. Existing conversations from before order persistence have no dashboard record. Customers can read their own order by ID; order collection queries require an owner UID filter for customers; unfiltered listing and fulfilment actions are administrator-only. Order records cannot be deleted through the client.

## Verify and deploy

```sh
npm test
npm run build
npx firebase-tools login
npx firebase-tools use --add
npx firebase-tools deploy --only firestore:rules,hosting
```

Production Firebase environment variables and the default project alias are configured. Hosting rewrites and security headers are included in `firebase.json`. Build with `npm run build`, then publish with `firebase deploy --only firestore,hosting`. Before taking orders, verify real inbox delivery, finish the admin's password setup and replace sample listings with real inventory.

## Artwork

Hero: `public/hero-toys.png`, created using the built-in image generation tool. Prompt: “Premium playful toy store hero photograph; large honey plush teddy on the right, mint/yellow trolley of colourful wooden blocks and stacking rings, aqua suitcase and coral blocks, powder-blue studio background, soft light, text-free, left-side negative space.” Category emoji are decorative. Product photographs load from Unsplash; replace them with actual product photos before selling.
