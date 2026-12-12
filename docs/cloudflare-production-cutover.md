# Cloudflare production cutover — NOT APPROVED

## Current state
Separate production config and entrypoint are candidates only. Existing staging config and Vercel production remain unchanged. No production deployment, DNS change, merge or live transaction is authorized.

## Release gates
- Run npm ci, npm test, npm run lint and npm run build; validate Wrangler bundle using the reviewed Wrangler version and --dry-run only.
- Compare all Vercel API routes against Worker routes; verify authenticated invoices including binary PDF, downloads, entitlement, payment verification and raw webhook signature/idempotency, Moments and auth redirects. Use isolated fixtures/test credentials; never live transactions for regression.
- Review shared adapter duplication and subscription/pass behavior; candidate intentionally retains subscription restrictions. Confirm existing production subscription obligations before cutover.
- Validate selective noindex, canonical URLs, sitemap, legacy redirects, private account caching, CSP, assets and 404 behavior. Ads/discover subdomains remain on existing origin; verify cross-origin framing before migration.
- Configure production secrets securely in Cloudflare only after separate approval. Review production Supabase URL, service-role key, Razorpay live key ID, secret, webhook secret, Google Translate key, frontend build variables and any other required bindings. Never log values.
- Review production config with activation flags disabled; enable only after separate release authorization and validated credentials. No routes are configured in the candidate.
- Snapshot existing DNS and deployment settings; confirm Vercel rollback origin remains operational and webhook routing is consistent. After approved cutover, smoke test; on failure restore original routing and reconcile payment events rather than replaying blindly. Worker rollback does not reverse database writes.

## Evidence
Configuration and candidate entrypoint committed to migration branch. Runtime results and complete parity remain pending; do not treat static review as a passing release test.
