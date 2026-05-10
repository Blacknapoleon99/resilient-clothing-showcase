# Local Verification Checklist

## Recommended Run Order
- [ ] Start with the fast path first:
  1. Run all quality gates.
  2. Run the client locally against the deployed API.
  3. Verify auth, consent, admin 2FA, wishlist, cart, and shipping-country gating.
  4. Only move to full local API testing when you need to inspect D1 rows or debug checkout/webhook behavior more deeply.
- [ ] Treat Stripe webhook, refund, and dispute testing as a second pass.
  - Local browser flows can confirm most of the app wiring.
  - Real Stripe event delivery still needs a public endpoint or dashboard replay against staging/production.

## Before You Start
- [ ] Install dependencies in both apps:
  ```bash
  cd C:\GitHub\rslnt\client
  npm ci
  ```
  ```bash
  cd C:\GitHub\rslnt\server
  npm ci
  ```
- [ ] Make sure your Worker dev environment has the required secrets and bindings available.
- [ ] Decide which mode you want:
  - Fast UI verification: run the client locally and let Vite proxy to the existing deployed API.
  - Full-stack verification: run the client locally and point it at a local `wrangler dev --env development` API.

## Important Proxy Warning
- [ ] Understand the default Vite behavior in [client/vite.config.ts](/C:/GitHub/rslnt/client/vite.config.ts):
  - If you do nothing, `/api` proxies to `http://localhost:8787`.
  - If you want the client to talk to your local Worker, start Vite with `RSLNT_PROXY_TARGET=http://localhost:8787`.

## Quality Gates
- [ ] Client lint:
  ```bash
  cd C:\GitHub\rslnt\client
  npm run lint
  ```
- [ ] Client typecheck:
  ```bash
  cd C:\GitHub\rslnt\client
  npm run typecheck
  ```
- [ ] Client production build:
  ```bash
  cd C:\GitHub\rslnt\client
  npm run build
  ```
- [ ] Server lint:
  ```bash
  cd C:\GitHub\rslnt\server
  npm run lint
  ```
- [ ] Server typecheck:
  ```bash
  cd C:\GitHub\rslnt\server
  npm run typecheck
  ```
- [ ] Server tests:
  ```bash
  cd C:\GitHub\rslnt\server
  npm test
  ```
- [ ] API smoke checks:
  ```bash
  cd C:\GitHub\rslnt\server
  npm run verify:core-wiring
  npm run verify:admin-contracts
  ```

## Start The Apps

### Option A: Client Local, API Deployed
- [ ] Start the client:
  ```bash
  cd C:\GitHub\rslnt\client
  npm run dev
  ```
- [ ] Confirm Vite opened `http://localhost:5173`.
- [ ] Confirm browser traffic goes to `/api/...` and Vite proxies it to the live API.

### Option B: Full Local Client + Local API
- [ ] Decide whether you want the local Worker to use the configured dev resources or a fresh local D1 file.
  - Simpler path: use the configured development environment and inspect the existing dev data.
  - Deeper debugging path: use a fresh local D1 file and initialize the schema before testing checkout/order flows.
- [ ] If you are using a fresh local D1 file, initialize the schema first:
  ```bash
  cd C:\GitHub\rslnt\server
  Get-ChildItem .\migrations\*.sql | Sort-Object Name | ForEach-Object { npx wrangler d1 execute resilient-db-dev --local --file="$($_.FullName)" }
  ```
- [ ] Start the API:
  ```bash
  cd C:\GitHub\rslnt\server
  npx wrangler dev --env development
  ```
- [ ] In a second terminal, start the client with the local API proxy target:
  ```bash
  cd C:\GitHub\rslnt\client
  $env:RSLNT_PROXY_TARGET='http://localhost:8787'
  npm run dev
  ```
- [ ] Confirm browser traffic goes to `/api/...` and Vite proxies it to `http://localhost:8787`.

## Auth And Session Checklist
- [ ] Open the storefront in a fresh private window.
- [ ] Register a new customer account.
- [ ] In DevTools Network, inspect `POST /auth/register`.
  - Expected: response contains `user` and `sessionEstablished`.
  - Expected: response does not contain a reusable `accessToken`.
- [ ] In DevTools Application -> Local Storage:
  - Expected: `auth_token` is not stored.
  - Expected: `auth_user` and `rslnt_session_hint` may be present.
- [ ] In DevTools Application -> Cookies for the API origin:
  - Expected: `access_token`
  - Expected: `refresh_token`
  - Expected: `csrf_token`
- [ ] Refresh the page.
  - Expected: you remain signed in.
- [ ] Update profile details.
  - Expected: `PUT /auth/profile` succeeds.
  - Expected: request includes `X-CSRF-Token`.
- [ ] Change password.
  - Expected: `PUT /auth/password` succeeds.
  - Expected: the session is cleared afterward and you need to log back in.
- [ ] Log in again.
  - Expected: `POST /auth/login` succeeds without returning a reusable bearer token.
- [ ] Log out.
  - Expected: `POST /auth/logout` succeeds.
  - Expected: cookies are cleared.

## Consent And Analytics Checklist
- [ ] Open the site in a fresh private window.
- [ ] Do not accept cookies yet.
  - Expected: no Clarity script loads.
  - Check Network for `clarity.ms` and Elements for the Clarity script tag.
- [ ] Click `Decline`.
  - Expected: Clarity still does not load.
- [ ] Reload and click `Accept`.
  - Expected: Clarity loads after consent.
- [ ] Confirm [client/src/components/CookieConsent.tsx](/C:/GitHub/rslnt/client/src/components/CookieConsent.tsx) behavior matches the banner copy and [client/src/main.tsx](/C:/GitHub/rslnt/client/src/main.tsx) only loads analytics after consent.

## Admin 2FA Checklist
- [ ] Log in with a `manager` or `super_admin` account at `/admin`.
- [ ] If the admin account does not have 2FA enabled:
  - Expected: protected admin APIs are blocked with `admin_2fa_required`.
- [ ] Sign in as an admin account and open Security Settings.
- [ ] Run 2FA setup and scan the QR code.
- [ ] Verify the TOTP code.
  - Expected: `/auth/2fa/verify` succeeds.
- [ ] Log out, then log back in.
  - Expected: login requires the second factor.
- [ ] After successful 2FA validation:
  - Expected: admin routes load normally.

## Wishlist And Customer Authenticated Features
- [ ] Log in as a customer.
- [ ] Add a product to wishlist.
  - Expected: `POST /wishlist/:productId` succeeds with cookies, not bearer auth.
- [ ] Remove the product from wishlist.
  - Expected: `DELETE /wishlist/:productId` succeeds.
- [ ] Add items to cart, refresh, and confirm the cart still syncs correctly after login.

## Shipping And Checkout Gating Checklist
- [ ] Add at least one product to cart.
- [ ] Verify shipping quote loads for `US`.
  - Expected: `POST /shipping/quote` returns rates.
- [ ] Change the shipping country to one you know is unsupported.
  - Expected: shipping quote fails or checkout is blocked.
- [ ] Start checkout with a supported shipping country.
  - Expected: `POST /checkout/create-session` succeeds.
  - Expected: the response includes `reservationExpiresAt`.
- [ ] Start checkout with an unsupported shipping country.
  - Expected: `POST /checkout/create-session` returns an error.

## Reservation And Order DB Checklist
- [ ] After creating a checkout session, inspect the order row:
  ```bash
  cd C:\GitHub\rslnt\server
  npx wrangler d1 execute resilient-db-dev --command "select id, order_number, status, payment_status, reservation_expires_at from orders order by created_at desc limit 5;"
  ```
- [ ] If your local API is using local D1 instead of remote dev D1, rerun that command with `--local`.
- [ ] Confirm the latest order has:
  - `status = pending`
  - `payment_status = pending`
  - a non-null `reservation_expires_at`
- [ ] Inspect reservations:
  ```bash
  npx wrangler d1 execute resilient-db-dev --command "select order_id, product_id, variant_id, quantity, status, expires_at from inventory_reservations order by created_at desc limit 10;"
  ```
- [ ] Confirm the new order has `inventory_reservations` with `status = active`.
- [ ] Confirm stock dropped immediately for the reserved item.

## Refund And Dispute Data Checklist
- [ ] Check the new tables exist:
  ```bash
  npx wrangler d1 execute resilient-db-dev --command "select name from sqlite_master where type='table' and name in ('stripe_webhook_events','inventory_reservations','order_refunds','order_disputes');"
  ```
- [ ] Confirm the order table has new columns:
  ```bash
  npx wrangler d1 execute resilient-db-dev --command "pragma table_info(orders);"
  ```
- [ ] Verify that you see:
  - `payment_status`
  - `stripe_charge_id`
  - `refunded_amount_cents`
  - `tax_snapshot`
  - `reservation_expires_at`
  - `reservation_released_at`
  - `last_webhook_event_id`

## Webhook, Refund, And Dispute End-To-End Checklist
- [ ] Understand the local limitation:
  - Stripe will not deliver real webhook events to plain localhost without a public tunnel or Stripe CLI.
- [ ] Treat this as expected, not as a failed local setup.
  - Your local browser checks can still validate the auth/session, cookie, CSRF, reservation, and admin flows.
  - The missing piece is external Stripe delivery, not the internal route wiring.
- [ ] For true end-to-end verification, use one of these:
  - replay Stripe events from the Stripe Dashboard to a deployed or publicly reachable environment
  - expose your local Worker through a tunnel and point Stripe at that URL
- [ ] After replaying a checkout completion event:
  - Expected: `stripe_webhook_events` contains the event with `processing_status = processed`
  - Expected: the order becomes `payment_status = paid`
  - Expected: active reservations convert or inventory deducts
- [ ] After replaying `checkout.session.expired`:
  - Expected: the order becomes `cancelled`
  - Expected: reservations become `expired`
  - Expected: stock is restored
- [ ] After replaying refund events:
  - Expected: rows appear in `order_refunds`
  - Expected: the order moves to `partially_refunded` or `refunded`
- [ ] After replaying dispute events:
  - Expected: rows appear in `order_disputes`
  - Expected: the order/payment status reflects the dispute state

## Admin Refund Checklist
- [ ] Open the admin order detail for a paid order.
- [ ] Trigger the refund action once that UI or API path is wired into your flow.
- [ ] Expected API behavior in [server/src/routes/orders.ts](/C:/GitHub/rslnt/server/src/routes/orders.ts):
  - a Stripe refund is created
  - a local `order_refunds` row is created
  - final order state is reconciled by webhook delivery

## Policy And Security Headers Checklist
- [ ] Open `/privacy` and `/terms`.
  - Expected: policy dates are current.
  - Expected: copy says analytics only load after consent.
  - Expected: returns/refunds are described as a manual review workflow.
- [ ] Build the client and inspect the generated `_headers` file:
  - [client/public/_headers](/C:/GitHub/rslnt/client/public/_headers)
  - Expected: CSP, `frame-ancestors`, HSTS, `nosniff`, `Referrer-Policy`, `Permissions-Policy`

## Post-Deploy Checklist
- [ ] Run:
  ```bash
  cd C:\GitHub\rslnt\server
  npm run verify:core-wiring
  npm run verify:admin-contracts
  ```
- [ ] Replay at least one real Stripe checkout success event.
- [ ] Replay at least one refund event.
- [ ] Confirm production `stripe_webhook_events` rows move to `processed`.
- [ ] Confirm manager-token smoke checks pass once you provide `VERIFY_BEARER_TOKEN`.

## If Something Fails
- [ ] Check [server/src/routes/auth.ts](/C:/GitHub/rslnt/server/src/routes/auth.ts) for session/cookie behavior.
- [ ] Check [server/src/routes/checkout.ts](/C:/GitHub/rslnt/server/src/routes/checkout.ts) for webhook and reservation behavior.
- [ ] Check [server/src/routes/orders.ts](/C:/GitHub/rslnt/server/src/routes/orders.ts) for refund creation and order detail responses.
- [ ] Check [client/src/lib/http.ts](/C:/GitHub/rslnt/client/src/lib/http.ts) for CSRF and refresh behavior.
- [ ] Check [docs/09-OPERATIONS-RUNBOOK.md](/C:/GitHub/rslnt/docs/09-OPERATIONS-RUNBOOK.md) for backup, rollback, and incident steps.
