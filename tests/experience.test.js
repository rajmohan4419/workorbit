import {describe,it,expect} from 'vitest';
import {elapsedExperience} from '../src/engines/experience';
describe('calendar experience',()=>{
 it('counts leap-year anniversary',()=>expect(elapsedExperience('2020-02-29','2021-02-28')).toEqual({years:1,months:0,days:0,totalDays:365}));
 it('counts end of month',()=>expect(elapsedExperience('2024-01-31','2024-03-01')).toEqual({years:0,months:1,days:1,totalDays:30}));
 it('counts zero days',()=>expect(elapsedExperience('2024-01-01','2024-01-01')).toEqual({years:0,months:0,days:0,totalDays:0}));
 it('rejects invalid and reversed dates',()=>{expect(elapsedExperience('2024-02-30','2024-03-01')).toBeNull();expect(elapsedExperience('2024-02-01','2024-01-01')).toBeNull();});
});
