import { describe,it,expect } from 'vitest';
import { estimateSalary,annualProfessionalTax,PT_STATES } from '../src/engines/salaryEstimate';
const base={ctc:1000000,basicPct:40,variable:0,gratuity:0,state:'Karnataka',regime:'new'};
describe('current salary estimate',()=>{
 it('uses revised PF cap and Karnataka annual PT',()=>{
  const r=estimateSalary(base);
  expect(r.monthlyPf).toBe(3000);
  expect(r.employeePf).toBe(36000);
  expect(r.employerPf).toBe(36000);
  expect(r.pt).toBe(2500);
  expect(r.monthlyTakeHome).toBeCloseTo(77125,2);
  expect(estimateSalary({...base,pfMode:'legacy'}).monthlyPf).toBe(1800);
 });
 it('supports actual PF wages and no-PF eligible estimates',()=>{
  expect(estimateSalary({...base,pfWages:18000}).monthlyPf).toBe(2160);
  expect(estimateSalary({...base,pfMode:'none'}).monthlyPf).toBe(0);
 });
 it('uses current annualized PT, requires confirmation for conditional jurisdictions',()=>{
  expect(PT_STATES).toHaveLength(36);
  expect(annualProfessionalTax('Odisha',50000)).toBe(0);
  expect(annualProfessionalTax('West Bengal',60000)).toBe(2040);
  expect(annualProfessionalTax('Andhra Pradesh',20000)).toBe(1800);
  expect(annualProfessionalTax('Tamil Nadu',60000)).toBeNull();
  expect(annualProfessionalTax('Tamil Nadu',60000,2500)).toBe(2500);
  expect(annualProfessionalTax('Karnataka',50000,2501)).toBeNull();
 });
 it('includes variable pay in annual tax but excludes it from regular monthly cash',()=>{
  const r=estimateSalary({...base,ctc:1800000,variable:200000});
  expect(r.annualTakeHome-r.fixedTakeHome).toBe(200000);
  expect(r.taxable).toBe(r.fixedGross+200000-r.standardDeduction);
 });
 it('rejects impossible salary structure and unconfirmed PT',()=>{
  expect(estimateSalary({...base,basicPct:100})).toBeNull();
  expect(estimateSalary({...base,state:'Punjab'})).toBeNull();
 });
});

describe('payslip-style reconciliation (synthetic data)',()=>{
 it('includes and reverses noncash benefits and employer PF exactly once',()=>{
  const r=estimateSalary({...base,ctc:1200000,basicPct:45,hraPct:50,nonCashMonthly:3500,month:11});
  expect(r.monthlyGrossPresentation).toBe(100000);
  expect(r.monthlyDeductions).toBe(9700);
  expect(r.monthNet).toBe(90300);
  expect(r.monthlyGrossPresentation-r.monthlyDeductions).toBeCloseTo(r.monthNet,2);
  expect((r.basic+r.hra+r.specialAllowance+r.annualNonCash+r.employerPf)/12).toBeCloseTo(r.monthlyGrossPresentation,2);
  const feb=estimateSalary({...base,ctc:1200000,basicPct:45,hraPct:50,nonCashMonthly:3500,month:2});
  expect(feb.monthNet).toBe(90200);
 });
});
