import { describe, expect, it } from 'vitest';
import { isRegularAdTool } from '../src/lib/regularAds';

describe('regular advertising eligibility', () => {
  it.each(['video-to-gif','image-to-gif','length-converter','percentage'])('allows %s', slug => {
    expect(isRegularAdTool({slug,status:'live'},true)).toBe(true);
  });
  it.each(['bank-reconciliation','gstr-2b-reconciliation','gst-invoice-generator','salary-sheet-excel','pdf-workspace','excel-engine','jwt-decoder','password-generator','account','unknown'])('excludes %s', slug => {
    expect(isRegularAdTool({slug,status:'live'},true)).toBe(false);
  });
  it('excludes missing, planned and variant tools', () => {
    expect(isRegularAdTool(null,true)).toBe(false);
    expect(isRegularAdTool({slug:'video-to-gif',status:'planned'},true)).toBe(false);
    expect(isRegularAdTool({slug:'video-to-gif',status:'live'},false)).toBe(false);
    expect(isRegularAdTool({slug:'video-to-gif',status:'live',isVariant:true},true)).toBe(false);
  });
});
