import { describe, it, expect } from 'vitest';
import { convertTemperature, TEMPERATURE_UNITS } from '../src/engines/temperature';
describe('temperature conversion',()=>{
  const freezing={C:0,F:32,K:273.15,R:491.67,Re:0};
  const boiling={C:100,F:212,K:373.15,R:671.67,Re:80};
  for(const [label,point] of Object.entries({freezing,boiling})) {
    it('converts every scale pair at '+label,()=>{
      for(const from of Object.keys(TEMPERATURE_UNITS)) for(const to of Object.keys(TEMPERATURE_UNITS)) expect(convertTemperature(point[from],from,to)).toBeCloseTo(point[to],8);
    });
  }
  it('handles negative temperatures',()=>expect(convertTemperature(-40,'C','F')).toBeCloseTo(-40,8));
  it('handles absolute zero',()=>expect(convertTemperature(-459.67,'F','K')).toBe(0));
  it('rejects invalid and below absolute zero values',()=>{
    for(const input of ['', 'Infinity','-274']) expect(convertTemperature(input,'C','K')).toBeNull();
    expect(convertTemperature(-1,'K','C')).toBeNull();
    expect(convertTemperature(1,'invalid','C')).toBeNull();
  });
});
