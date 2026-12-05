import { describe,it,expect } from 'vitest';
import { getUtcTimestamp,formatZoneTime } from '../src/tools/timezone/timezoneUtils';
describe('time zone comparison',()=>{
  it('converts the six destinations from the reported UAT source time',()=>{
    const instant=getUtcTimestamp(2026,12,5,16,13,'Asia/Kolkata');
    expect(instant.toISOString()).toBe('2026-12-05T10:43:00.000Z');
    const expected={'Asia/Singapore':'18:43','Asia/Tokyo':'19:43','Asia/Hong_Kong':'18:43','Asia/Shanghai':'18:43','Asia/Bangkok':'17:43','Australia/Sydney':'21:43'};
    for(const [zone,time] of Object.entries(expected))expect(formatZoneTime(instant,zone).timeStr).toBe(time);
  });
  it('shows the correct destination calendar day across midnight',()=>{
    const instant=getUtcTimestamp(2026,12,5,23,30,'Asia/Kolkata');
    const result=formatZoneTime(instant,'Asia/Tokyo');
    expect(result.localDateStr).toBe('2026-12-06');
    expect(result.timeStr).toBe('03:00');
  });
});
