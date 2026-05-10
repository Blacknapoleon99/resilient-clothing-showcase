# Operations Runbook

## Scope
- Storefront: Cloudflare Pages frontend
- API: Cloudflare Workers
- Database: Cloudflare D1
- Object storage: Cloudflare R2
- Payments: Stripe Checkout + webhooks
- Email: Resend

## Daily Checks
- Confirm the latest `CI` workflow passed before promoting `main`.
- Review failed Stripe webhook deliveries and retry any failed events.
- Check for orders with `payment_status = disputed`, `partially_refunded`, or `refunded`.
- Review orders with `fulfillment_hold_reason IS NOT NULL`.
- Confirm Resend delivery failures are empty or understood.

## Incident Response
- Checkout failures:
  - Verify `/checkout/create-session` is returning 200 in logs.
  - Check Stripe Dashboard for checkout session creation failures.
  - Inspect API logs using the `X-Request-Id` from the client response when available.
- Webhook failures:
  - Check `stripe_webhook_events` for rows with `processing_status = 'failed'`.
  - Fix the underlying issue, then use Stripe Dashboard to replay the failed event.
  - Confirm the row moves to `processed`.
- Refund/dispute issues:
  - Review `order_refunds` and `order_disputes` for the affected order.
  - Confirm the order’s `payment_status` matches the latest Stripe event.
  - If an admin-created refund exists in Stripe but not locally, replay the related webhook.
- Fulfillment holds:
  - Review the order’s selected shipping snapshot and stored shipping address.
  - Clear the hold only after the mismatch is resolved and documented.

## D1 Backup And Restore
- Before risky schema or data work:
  - Export the production database with `wrangler d1 export resilient-db-prod --env production`.
  - Store the export in a dated secure location outside the repo.
- Restore procedure:
  - Create a fresh backup before restoring anything.
  - Import the validated export into the target D1 database with `wrangler d1 execute ... --file`.
  - Run `node scripts/reconcile-d1-schema.mjs production --verify-only`.
  - Smoke-test public routes and admin contracts after restore.

## Secret Rotation
- Rotate these together when applicable:
  - `JWT_SECRET`
  - `STRIPE_SECRET_KEY`
  - `STRIPE_WEBHOOK_SECRET`
  - `RESEND_API_KEY`
  - Cloudflare API tokens used by deploy workflows
- Rotation checklist:
  - Add the new secret in the provider dashboard first.
  - Update GitHub Actions secrets and Cloudflare Worker/Page secrets.
  - Deploy the API.
  - Run `CI`, then `verify:core-wiring`, then `verify:admin-contracts`.
  - Remove the old secret only after verification passes.

## Deployment Rollback
- Frontend rollback:
  - Re-deploy the previous successful Cloudflare Pages build.
  - Confirm storefront load, login, and checkout handoff.
- API rollback:
  - Re-deploy the last known good Worker build from the previous commit.
  - Re-run post-deploy smoke checks immediately after rollback.
- Database rollback:
  - Prefer forward-fixes for data issues.
  - Use D1 restore only for severe corruption or destructive migration incidents.

## Release Checklist
- `client`: `npm run lint`, `npm run typecheck`, `npm run build`
- `server`: `npm run lint`, `npm run typecheck`, `npm test`
- GitHub Actions:
  - `CI`
  - `Deploy Client to Cloudflare Pages`
  - `Deploy API to Cloudflare Workers`
- Runtime verification:
  - `npm run verify:core-wiring`
  - `npm run verify:admin-contracts`
