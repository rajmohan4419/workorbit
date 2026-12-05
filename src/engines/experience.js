const DAY = 86400000;
function parseDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(value + 'T00:00:00Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0,10) === value ? date : null;
}
function addMonths(date, months) {
  const result = new Date(date);
  const day = result.getUTCDate();
  result.setUTCDate(1);
  result.setUTCMonth(result.getUTCMonth()+months);
  const last = new Date(result);
  last.setUTCMonth(last.getUTCMonth()+1,0);
  result.setUTCDate(Math.min(day,last.getUTCDate()));
  return result;
}
export function elapsedExperience(from,to) {
  const start=parseDate(from),end=parseDate(to);
  if(!start||!end||end<start)return null;
  let months=(end.getUTCFullYear()-start.getUTCFullYear())*12+end.getUTCMonth()-start.getUTCMonth();
  if(addMonths(start,months)>end)months--;
  return {years:Math.floor(months/12),months:months%12,days:Math.round((end-addMonths(start,months))/DAY),totalDays:Math.round((end-start)/DAY)};
}
