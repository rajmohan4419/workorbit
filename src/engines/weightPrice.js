// Unit factors are expressed in grams. Preserve precision until display.
export function calculateWeightPrice({ value, unitPrice, fromFactor, pricingFactor }) {
  if (value == null || unitPrice == null || String(value).trim() === '' || String(unitPrice).trim() === '') return null;
  const weight = Number(value), rate = Number(unitPrice);
  if (![weight, rate, fromFactor, pricingFactor].every(Number.isFinite) || weight < 0 || rate < 0 || fromFactor <= 0 || pricingFactor <= 0) return null;
  const total = weight * (fromFactor / pricingFactor) * rate;
  return Number.isFinite(total) ? total : null;
}
