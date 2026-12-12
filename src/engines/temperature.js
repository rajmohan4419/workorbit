export const TEMPERATURE_UNITS = { C:'Celsius (°C)', F:'Fahrenheit (°F)', K:'Kelvin (K)', R:'Rankine (°R)', Re:'Réaumur (°Ré)' };
export function convertTemperature(value, from, to) {
  if (value == null || String(value).trim()==='' || !Object.hasOwn(TEMPERATURE_UNITS,from) || !Object.hasOwn(TEMPERATURE_UNITS,to)) return null;
  const n=Number(value);
  if (!Number.isFinite(n)) return null;
  const k=from==='C'?n+273.15:from==='F'?(n+459.67)*5/9:from==='K'?n:from==='R'?n*5/9:n*5/4+273.15;
  if (!Number.isFinite(k)||k < -1e-10) return null;
  const v=Math.max(0,k);
  const result=to==='C'?v-273.15:to==='F'?v*9/5-459.67:to==='K'?v:to==='R'?v*9/5:(v-273.15)*4/5;
  return Number.isFinite(result)?result:null;
}
