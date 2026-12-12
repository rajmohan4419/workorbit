import { describe,it,expect } from 'vitest';
import { COUNTRIES, US_STATUSES, calculateGlobalIncomeTax as calc } from '../src/engines/globalIncomeTax';
describe('global income tax regression',()=>{
  it('calculates the reported 8,090,900 joint income without NaN',()=>{
    const r=calc('us',8090900,'joint');
    expect(r.taxable).toBe(8058700);
    expect(r.tax).toBeCloseTo(2903883.5,2);
    expect(r.effective).toBeCloseTo(35.89,2);
  });
  it('uses the correct standard deduction for each US status',()=>{
    for(const [status,deduction] of Object.entries({single:16100,joint:32200,separate:16100,head:24150})) expect(calc('us',100000,status).taxable).toBe(100000-deduction);
  });
  it('never double subtracts a tax-free band or treats the Canadian basic credit as a deduction',()=>{
    expect(calc('uk',50000).tax).toBeCloseTo(7486,2);
    expect(calc('uk',125140).taxable).toBe(125140);
    expect(calc('australia',45000).tax).toBeCloseTo(4020,2);
    expect(calc('canada',100000).taxable).toBe(100000);
    expect(calc('canada',100000).credit).toBeCloseTo(2303.28,2);
    expect(calc('germany',20000).tax).toBeGreaterThan(0);
  });
  it('returns finite nonnegative values for every country and supported status',()=>{
    for(const country of Object.keys(COUNTRIES)) for(const status of Object.keys(US_STATUSES)) for(const amount of [0,1,100000,8090900,1000000000]){
      const r=calc(country,amount,status);
      expect(r).not.toBeNull();
      expect([r.tax,r.taxable,r.effective].every(x=>Number.isFinite(x)&&x>=0)).toBe(true);
    }
  });
  it('rejects unsupported keys and invalid inputs',()=>{
    for(const income of ['',-1,Infinity,NaN,'invalid',null])expect(calc('us',income)).toBeNull();
    expect(calc('constructor',100000)).toBeNull();
    expect(calc('us',100000,'constructor')).toBeNull();
  });
});
