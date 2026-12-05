export const COUNTRIES = {
  us: {
    name: 'United States — Federal',
    currency: '$',
    note: '2026 regular federal income tax on ordinary income. State/local taxes, AMT, payroll taxes and other special taxes are excluded. Assumes eligibility for the standard deduction.',
    brackets: { single: [[12400,.10],[50400,.12],[105700,.22],[201775,.24],[256225,.32],[640600,.35],[Infinity,.37]], joint: [[24800,.10],[100800,.12],[211400,.22],[403550,.24],[512450,.32],[768700,.35],[Infinity,.37]], separate: [[12400,.10],[50400,.12],[105700,.22],[201775,.24],[256225,.32],[384350,.35],[Infinity,.37]], head: [[17700,.10],[67450,.12],[105700,.22],[201750,.24],[256200,.32],[640600,.35],[Infinity,.37]] },
    deduction: { single: 16100, joint: 32200, separate: 16100, head: 24150 }
  },
  uk: {
    name: 'United Kingdom — England/Wales/NI',
    currency: '£',
    note: '2026–27 non-savings, non-dividend income before Personal Allowance. Scotland uses different rates.',
    brackets: [[37700,.20],[125140,.40],[Infinity,.45]],
    deduction: 12570
  },
  canada: {
    name: 'Canada — Federal',
    currency: 'C$',
    note: '2026 federal tax estimate on taxable income, including only the basic personal tax credit. Assumes net income equals taxable income; provincial taxes and other credits are excluded.',
    brackets: [[58523,.14],[117045,.205],[181440,.26],[258482,.29],[Infinity,.33]],
    deduction: 16452
  },
  australia: {
    name: 'Australia — Resident',
    currency: 'A$',
    note: '2026–27 resident rates on taxable income, before offsets. Medicare levy and other charges are excluded.',
    brackets: [[18200,0],[45000,.15],[135000,.30],[190000,.37],[Infinity,.45]],
    deduction: 18200
  },
  singapore: {
    name: 'Singapore — Resident',
    currency: 'S$',
    note: 'Resident progressive rates from YA 2024 onwards. Chargeable income is used.',
    brackets: [[20000,0],[30000,.02],[40000,.035],[80000,.07],[120000,.115],[160000,.15],[200000,.18],[240000,.19],[280000,.195],[320000,.20],[500000,.22],[1000000,.23],[Infinity,.24]],
    deduction: 0
  },
  germany: {
    name: 'Germany — Individual',
    currency: '€',
    note: '2026 individual tariff on taxable income; basic allowance is built into the tariff. Solidarity surcharge, church tax and social contributions are excluded.',
    deduction: 12348
  },
  japan: {
    name: 'Japan — National income tax',
    currency: '¥',
    note: 'National income tax only, using the 2026 seven-rate schedule. Local inhabitant tax and reconstruction surcharge are excluded.',
    brackets: [[1949000,.05],[3299000,.10],[6949000,.20],[8999000,.23],[17999000,.33],[39999000,.40],[Infinity,.45]],
    deductions: [0,97500,427500,636000,1536000,2796000,4796000]
  },
  uae: {
    name: 'United Arab Emirates',
    currency: 'AED',
    note: 'No UAE federal personal income tax on individuals. This calculator returns zero personal income tax.',
    brackets: [[Infinity,0]],
    deduction: 0
  }
};

function progressive(income, brackets) {
  let previous = 0;
  let tax = 0;
  for (const [limit, rate] of brackets) {
    const taxable = Math.max(0, Math.min(income, limit) - previous);
    tax += taxable * rate;
    previous = limit;
    if (income <= limit) break;
  }
  return tax;
}

function germanyTax(income) {
  const x = Math.floor(Math.max(0, income));
  if (x <= 12348) return 0;
  if (x <= 17799) {
    const y = (x - 12348) / 10000;
    return (914.51 * y + 1400) * y;
  }
  if (x <= 69878) {
    const z = (x - 17799) / 10000;
    return (173.10 * z + 2397) * z + 1034.87;
  }
  if (x <= 277825) return .42 * x - 11135.63;
  return .45 * x - 19470.38;
}

function japanTax(income) {
  const x = Math.max(0, Math.floor(income / 1000) * 1000);
  const rates = [0.05,0.10,0.20,0.23,0.33,0.40,0.45];
  const thresholds = [1949000,3299000,6949000,8999000,17999000,39999000,Infinity];
  let index = thresholds.findIndex(t => x <= t);
  if (index < 0) index = 6;
  return x * rates[index] - [0,97500,427500,636000,1536000,2796000,4796000][index];
}

// Reference: IRS Rev. Proc. 2025-32 (2026 rate tables and standard deductions);
// GOV.UK income-tax rates and allowances; CRA 2026 federal brackets and basic personal credit;
// ATO 2026–27 resident rates; Germany EStG §32a.
export const US_STATUSES = {single:'Single',joint:'Married filing jointly',separate:'Married filing separately',head:'Head of household'};
export function calculateGlobalIncomeTax(country, income, status='single') {
  if (!Object.hasOwn(COUNTRIES,country) || income == null || String(income).trim()==='') return null;
  const gross=Number(income);
  if (!Number.isFinite(gross) || gross<0 || gross>Number.MAX_SAFE_INTEGER) return null;
  const config=COUNTRIES[country];
  let taxable=gross, tax=0, allowance=0, credit=0;
  if(country==='us'){
    if(!Object.hasOwn(US_STATUSES,status))return null;
    allowance=Math.min(gross,config.deduction[status]);
    taxable=gross-allowance;
    tax=progressive(taxable,config.brackets[status]);
  } else if(country==='uk'){
    allowance=Math.min(gross,Math.max(0,12570-Math.max(0,gross-100000)/2));
    taxable=gross-allowance;
    tax=progressive(taxable,config.brackets);
  } else if(country==='canada'){
    const bpa=16452-(16452-14829)*Math.min(1,Math.max(0,(gross-181440)/(258482-181440)));
    const beforeCredit=progressive(gross,config.brackets);
    credit=Math.min(beforeCredit,bpa*.14);
    tax=beforeCredit-credit;
  } else if(country==='germany'){
    tax=Math.floor(germanyTax(gross));
  } else if(country==='japan'){
    taxable=Math.floor(gross/1000)*1000;
    tax=japanTax(taxable);
  } else {
    tax=progressive(gross,config.brackets);
  }
  tax=Math.max(0,tax);
  const effective=gross?tax/gross*100:0;
  return [tax,taxable,effective].every(Number.isFinite)?{gross,taxable,tax,effective,allowance,credit,config}:null;
}
