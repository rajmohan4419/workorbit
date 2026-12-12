// Unix timestamps use whole seconds, including dates before the epoch.
export function unixToUtc(value) {
  const raw=String(value??'').trim();
  if(!/^[+-]?\d+$/.test(raw))return null;
  const seconds=Number(raw);
  if(!Number.isSafeInteger(seconds))return null;
  const date=new Date(seconds*1000);
  return Number.isFinite(date.getTime())?date.toISOString():null;
}

export function dateToUnix(value,zone='local') {
  if(!['local','UTC'].includes(zone))return null;
  const match=/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(value??'');
  if(!match)return null;
  const [year,month,day,hour,minute,second]=match.slice(1).map(v=>Number(v??0));
  if(year<1||month<1||month>12||day<1||day>31||hour>23||minute>59||second>59)return null;
  const normalized=match[1]+'-'+match[2]+'-'+match[3]+'T'+match[4]+':'+match[5]+':'+String(second).padStart(2,'0');
  const date=new Date(normalized+(zone==='UTC'?'Z':''));
  if(!Number.isFinite(date.getTime()))return null;
  const prefix=zone==='UTC'?'getUTC':'get';
  const parts=['FullYear','Month','Date','Hours','Minutes','Seconds'].map(k=>date[prefix+k]());
  if(![year,month-1,day,hour,minute,second].every((n,i)=>n===parts[i]))return null;
  return String(date.getTime()/1000);
}

export function utcComparisonPath(iso) {
  // The comparison tool accepts four-digit calendar years from 0100 onward.
  if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.000Z$/.test(iso??'')||Number(iso.slice(0,4))<100)return null;
  const params=new URLSearchParams({from:'UTC',date:iso.slice(0,10),time:iso.slice(11,19),to:'Asia/Kolkata,America/New_York,Europe/London,Asia/Tokyo'});
  return '/tools/timezone-converter?'+params.toString();
}
