# Cloudflare P0 rehearsal

Only deploy wrangler.jsonc to orbitboard-worker. Verify the build Supabase URL and public key belong to payment UAT, and match the account and payment bindings. The UAT-only pass fixture matches the existing pro_pass_90d plan (INR 499, 90 days). Do not seed or change the production catalogue.

## Checks

- Run npm ci, npm run lint, npm test and npm run build. Dry-run both configurations with Wrangler. Verify the served version and run the staging smoke workflow checks, including trailing slashes. Record the previous active Worker version before deploying.
- Run tests/invoice-migration.test.js to rehearse schema installation and rollback in disposable PostgreSQL. Check project migration history before applying the invoice migration. Require invoice_policy, invoice_usage, invoice_preferences, invoice_snapshots, invoice_audit and finalize_invoice. Validate two accounts, PDF generation, owner-only history and download.
- Confirm sign-in, session refresh, token expiry, logout and direct navigation to /account on the staged build. Verify the payment provider test callback, both event arrival orders and one grant per payment. Never replay live events.
- Keep production flags false. Production keep_vars is false. Supply reviewed SUPABASE_URL and RAZORPAY_KEY_ID at release alongside explicitly approved flags. Verify ASSETS and secret bindings on the exact release. Require separate authorization for production schema changes and traffic.

## Recovery

Record the version, routing, origin, payment callback and outstanding order reconciliation checkpoint before a change. If smoke fails restore the previous known-good Worker version, including its assets and bindings. Verify its health. Do not remove ledger entries or roll back a database with new purchases. Pause new pass orders and reconcile provider captures against payments and entitlement_events before resuming sales. If reverting a future production cutover, restore the reviewed Vercel routing and single callback target, then run anonymous and authenticated smoke checks again.
