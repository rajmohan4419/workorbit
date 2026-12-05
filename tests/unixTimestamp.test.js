import { describe,it,expect } from 'vitest';
import { unixToUtc,dateToUnix,utcComparisonPath } from '../src/lib/unixTimestamp';
import { getUtcTimestamp,formatZoneTime } from '../src/tools/timezone/timezoneUtils';
describe('Unix timestamp conversion',()=>{
  it('converts the reported Unix timestamp and epoch boundaries',()=>{
    expect(unixToUtc('1796468346')).toBe('2026-12-05T10:59:06.000Z');
    expect(unixToUtc('0')).toBe('1970-01-01T00:00:00.000Z');
    expect(unixToUtc('-1')).toBe('1969-12-31T23:59:59.000Z');
  });
  it('rejects empty, fractional, malformed and out-of-range Unix values',()=>{
    for(const v of ['', ' ', '1.5','1e3','0x10','Infinity','8640000000001'])expect(unixToUtc(v)).toBeNull();
  });
  it('converts explicit UTC and browser-local dates without silently normalizing invalid dates',()=>{
    expect(dateToUnix('1970-01-01T00:00:00','UTC')).toBe('0');
    expect(dateToUnix('2026-12-05T10:59:06','UTC')).toBe('1796468346');
    expect(dateToUnix('1991-07-15T01:15','local')).toBe(String(new Date('1991-07-15T01:15:00').getTime()/1000));
    for(const v of ['', '2026-02-30T10:00','2026-12-05T24:00','2026-12-05T12:00:60'])expect(dateToUnix(v,'UTC')).toBeNull();
  });
  it('hands off exact UTC date and seconds to the existing timezone tool',()=>{
    const url=new URL(utcComparisonPath(unixToUtc('1796468346')),'https://orbitboard.in');
    expect(url.pathname).toBe('/tools/timezone-converter');
    expect(url.searchParams.get('from')).toBe('UTC');
    expect(url.searchParams.get('date')).toBe('2026-12-05');
    expect(url.searchParams.get('time')).toBe('10:59:06');
    const utc=getUtcTimestamp(2026,12,5,10,59,'UTC',6);
    expect(utc.toISOString()).toBe('2026-12-05T10:59:06.000Z');
    expect(formatZoneTime(utc,'Asia/Kolkata').timeStr).toBe('16:29:06');
  });
});
