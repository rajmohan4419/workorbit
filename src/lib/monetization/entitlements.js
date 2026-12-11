import { getPlan, PLAN_CATALOG } from './planCatalog.js';
const ACTIVE_STATUSES = new Set(['active']);
// Existing legacy Pro pass is entitlement-only: never expose it as a recurring checkout plan.
// Reuse current Pro feature flags and conservative Pro limits; expiry comes from the paid database grant.
const LEGACY_PRO_PASS = Object.freeze({
  ...PLAN_CATALOG.pro_monthly,
  code: 'pro_pass_90d',
  name: 'OrbitBoard Pro (90-day pass)',
  billingInterval: null,
  razorpayPlanEnv: null,
});
function isWithinPaidPeriod(subscription, now) {
  if (!subscription?.current_period_end) return false;
  const end = new Date(subscription.current_period_end).getTime();
  return Number.isFinite(end) && end > now.getTime();
}
/** Resolve effective access from a trusted subscription record loaded server-side. */
export function resolveEntitlements(subscription, now = new Date()) {
  const active = Boolean(subscription && ACTIVE_STATUSES.has(subscription.status) && isWithinPaidPeriod(subscription, now));
  const plan = active ? (subscription.plan_code === LEGACY_PRO_PASS.code ? LEGACY_PRO_PASS : getPlan(subscription.plan_code)) : PLAN_CATALOG.free;
  const effectivePlan = plan || PLAN_CATALOG.free;
  return {
    planCode:effectivePlan.code, planName:effectivePlan.name, isPaid:effectivePlan.code !== 'free',
    features:{ ...effectivePlan.features }, limits:{ ...effectivePlan.limits },
    subscriptionStatus:active ? subscription.status : (subscription?.status || 'free'),
    currentPeriodEnd:active ? subscription.current_period_end || null : null,
  };
}
export function hasFeature(entitlements, featureKey) {
  return entitlements?.features?.[featureKey] === true;
}
export function getFeatureLimit(entitlements, featureKey) {
  const value = entitlements?.limits?.[featureKey];
  return Number.isInteger(value) ? value : 0;
}
