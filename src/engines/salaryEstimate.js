import { indiaTax } from '../lib/tax/india.js';

// Forward-looking annualized estimate, NOT a FY 2026-27 payroll ledger.
// Zoho 2025-09-01 baseline; later amendments must supersede it.
// Jurisdictions with local or conditional rules require a confirmed manual amount.
export const PT_SOURCE='https://www.zoho.com/in/payroll/academy/taxes-and-compliance/professional-tax-rules.html';
export const EPF_SOURCE='https://www.pib.gov.in/PressReleasePage.aspx?PRID=2310973&lang=1&reg=3';
export const PT_STATES=[
 'Andhra Pradesh','Arunachal Pradesh','Assam','Bihar','Chhattisgarh','Goa','Gujarat','Haryana','Himachal Pradesh','Jharkhand','Karnataka','Kerala','Madhya Pradesh','Maharashtra','Manipur','Meghalaya','Mizoram','Nagaland','Odisha','Punjab','Rajasthan','Sikkim','Tamil Nadu','Telangana','Tripura','Uttar Pradesh','Uttarakhand','West Bengal','Andaman and Nicobar Islands','Chandigarh','Dadra and Nagar Haveli and Daman and Diu','Delhi','Jammu and Kashmir','Ladakh','Lakshadweep','Puducherry'
];
const noTax=new Set(['Arunachal Pradesh','Goa','Haryana','Himachal Pradesh','Rajasthan','Uttar Pradesh','Uttarakhand','Andaman and Nicobar Islands','Chandigarh','Dadra and Nagar Haveli and Daman and Diu','Delhi','Jammu and Kashmir','Ladakh','Lakshadweep','Odisha','Chhattisgarh']);
export const MANUAL_PT_STATES=new Set(['Kerala','Tamil Nadu','Puducherry','Punjab','Meghalaya','Mizoram','Maharashtra','none']);
const slab=(n,bands)=>bands.find(([upper])=>n<=upper)?.[1]??0;
// Annualized, constant salary, no special exemptions. Manual override for any jurisdiction.
export function annualProfessionalTax(state,monthlyGross,manual='') {
 if(!Number.isFinite(monthlyGross)||monthlyGross<0)return null;
 if(String(manual).trim()!==''){const n=Number(manual);return Number.isFinite(n)&&n>=0&&n<=2500?n:null;}
 if(MANUAL_PT_STATES.has(state)||!PT_STATES.includes(state))return null;
 if(noTax.has(state))return 0;
 const y=monthlyGross*12;
 switch(state){
 case 'Andhra Pradesh':case 'Telangana':return 12*slab(monthlyGross,[[15000,0],[20000,150],[Infinity,200]]);
 case 'Assam':return 12*(monthlyGross>=25000?208:slab(monthlyGross,[[10000,0],[15000,150],[Infinity,180]]));
 case 'Bihar':return slab(y,[[300000,0],[500000,1000],[1000000,2000],[Infinity,2500]]);
 case 'Gujarat':return monthlyGross<=12000?0:2400;
 case 'Jharkhand':return 12*slab(y,[[300000,0],[500000,100],[800000,150],[1000000,175],[Infinity,208]]);
 case 'Karnataka':return monthlyGross>=25000?2500:0;
 case 'Madhya Pradesh':return slab(y,[[225000,0],[300000,1500],[400000,2000],[Infinity,2500]]);
 case 'Manipur':return slab(y,[[50000,0],[75000,1200],[100000,2000],[125000,2400],[Infinity,2500]]);
 case 'Nagaland':return 12*slab(monthlyGross,[[4000,0],[5000,35],[7000,75],[9000,110],[12000,180],[Infinity,208]]);
 case 'Sikkim':return 12*slab(monthlyGross,[[20000,0],[30000,125],[40000,150],[Infinity,200]]);
 case 'Tripura':return 12*slab(monthlyGross,[[7500,0],[15000,150],[Infinity,208]]);
 case 'West Bengal':return 12*slab(monthlyGross,[[20000,0],[30000,100],[50000,140],[100000,170],[Infinity,208]]);
 default:return null;
 }
}
export function estimateSalary({ctc,basicPct,variable,gratuity,pfMode='capped',pfWages='',state,manualPt='',regime='new',hraPct=50,nonCashMonthly=0,month=11}) {
 const raw=[ctc,basicPct,variable,gratuity];
 if(raw.some(v=>String(v??'').trim()===''))return null;
 const [annualCtc,pct,annualVariable,annualGratuity]=raw.map(Number);
 if(![annualCtc,pct,annualVariable,annualGratuity].every(n=>Number.isFinite(n)&&n>=0)||pct>100||annualCtc<=0||!['new','old'].includes(regime)||!['capped','full','none','legacy'].includes(pfMode))return null;
 const hraRate=Number(hraPct),benefit=Number(nonCashMonthly),payMonth=Number(month);
 if(!Number.isFinite(hraRate)||hraRate<0||hraRate>100||!Number.isFinite(benefit)||benefit<0||!Number.isInteger(payMonth)||payMonth<1||payMonth>12)return null;
 const basic=annualCtc*pct/100;
 const hra=basic*hraRate/100;
 const annualNonCash=benefit*12;
 const wages=String(pfWages).trim()===''?basic/12:Number(pfWages);
 if(!Number.isFinite(wages)||wages<0)return null;
 const ceiling=pfMode==='legacy'?15000:25000;
 const monthlyPf=pfMode==='none'?0:Math.round(.12*(pfMode==='full'?wages:Math.min(wages,ceiling)));
 const employeePf=monthlyPf*12, employerPf=employeePf;
 const fixedGross=annualCtc-employerPf-annualGratuity-annualVariable;
 if(fixedGross<0||basic+hra+annualNonCash>fixedGross||wages>fixedGross/12||employeePf>fixedGross)return null;
 const pt=annualProfessionalTax(state,fixedGross/12,manualPt);
 if(pt===null)return null;
 const standardDeduction=regime==='new'?75000:50000;
 // Assume full variable pay is paid and taxed as salary; exclude it from regular cash.
 const taxable=Math.max(0,fixedGross+annualVariable-standardDeduction-(regime==='old'?pt:0));
 const incomeTax=indiaTax(taxable,{regime,period:'ty2026-27'}).total;
 const fixedTakeHome=fixedGross-employeePf-incomeTax-pt-annualNonCash;
 const monthlyPt=state==='Karnataka'&&String(manualPt).trim()===''&&pt===2500?(payMonth===2?300:200):pt/12;
 const monthlyGrossPresentation=(fixedGross+employerPf)/12;
 const monthlyDeductions=(employeePf+employerPf+incomeTax)/12+monthlyPt+benefit;
 const monthNet=monthlyGrossPresentation-monthlyDeductions;
 if(fixedTakeHome<0)return null;
 return {annualCtc,basic,hra,annualNonCash,specialAllowance:fixedGross-basic-hra-annualNonCash,monthlyGrossPresentation,monthlyDeductions,monthlyPt,monthNet,payMonth,wages,monthlyPf,employeePf,employerPf,annualGratuity,annualVariable,fixedGross,taxable,standardDeduction,incomeTax,pt,monthlyTakeHome:fixedTakeHome/12,annualTakeHome:fixedTakeHome+annualVariable,fixedTakeHome};
}
