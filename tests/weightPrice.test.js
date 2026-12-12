import { describe, it, expect } from 'vitest';
import { calculateWeightPrice } from '../src/engines/weightPrice';
describe('weight pricing basis', () => {
  const price = (value, unitPrice, fromFactor, pricingFactor) => calculateWeightPrice({value, unitPrice, fromFactor, pricingFactor});
  it('prices the entered weight in the source unit', () => expect(price('10','12',1000,1000)).toBe(120));
  it('prices the converted weight using full precision', () => expect(price('10','12',1000,453.59237)).toBeCloseTo(264.5547146, 6));
  it('handles grams to kilograms', () => expect(price('250','120',1,1000)).toBe(30));
  it('supports the reverse direction', () => expect(price('10','12',453.59237,1000)).toBeCloseTo(54.4310844, 6));
  it('accepts zero values', () => { expect(price('0','12',1000,1)).toBe(0); expect(price('10','0',1000,1)).toBe(0); });
  it('rejects missing, negative, nonfinite or invalid factors', () => {
    for (const args of [['','12',1000,1],['1','',1000,1],['-1','12',1000,1],['1','-12',1000,1],['Infinity','12',1000,1],['1','12',1000,0],['1','12',1000,undefined],['1e308','12',1000,1]]) expect(price(...args)).toBeNull();
  });
});
