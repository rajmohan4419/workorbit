import { describe, it, expect } from 'vitest';
import { convertArea, formatAreaQuantity } from '../src/engines/area';
describe('Indian land area conversion',()=>{
  it('converts one acre to 40 guntas',()=>expect(convertArea(1,'acre','gunta')).toBeCloseTo(40,10));
  it('converts an acre to 43560 square feet',()=>expect(convertArea(1,'acre','sqft')).toBeCloseTo(43560,8));
  it('converts a gunta to 1089 square feet',()=>expect(convertArea(1,'gunta','sqft')).toBeCloseTo(1089,8));
  it('uses local Bigha and Biswa definitions',()=>{
    expect(convertArea(1,'bigha','sqft',27000,20)).toBeCloseTo(27000,8);
    expect(convertArea(1,'biswa','sqft',27000,20)).toBeCloseTo(1350,8);
  });
  it('rejects missing definitions, invalid units and negative inputs',()=>{
    expect(convertArea(1,'acre','bigha','')).toBeNull();
    expect(convertArea(1,'biswa','acre',27000,0)).toBeNull();
    expect(convertArea(-1,'acre','gunta')).toBeNull();
    expect(convertArea(1,'invalid','acre')).toBeNull();
  });
});
it('keeps area conversion results separate from unit definitions',()=>{
  expect(formatAreaQuantity(1,'acre')).toBe('1 acre');
  expect(formatAreaQuantity(convertArea(1,'acre','ground'),'ground')).toBe('18.15 grounds');
  expect(formatAreaQuantity(convertArea(1,'ground','sqft'),'sqft')).toBe('2,400 square feet');
  expect(formatAreaQuantity(1,'sqft')).toBe('1 square foot');
});
