import { existsSync } from 'node:fs';
import config from '../vercel.json';
import { describe, expect, it } from 'vitest';
import { isRegularAdTool } from '../src/lib/regularAds';

describe('regular advertising eligibility', () => {
  it.each(['video-to-gif','image-to-gif','length-converter','percentage','experience','notice-period','salary-hike','hsn-sac-search','gst'])('allows %s', slug => {
    expect(isRegularAdTool({slug,status:'live'},true)).toBe(true);
  });
  it.each(['bank-reconciliation','gstr-2b-reconciliation','gst-invoice-generator','salary-sheet-excel','pdf-workspace','excel-engine','jwt-decoder','password-generator','account','unknown','json-formatter','diff-checker','base64','pdf-e-sign','payslip-generator','tds-calculator-india','income-tax-india'])('excludes %s', slug => {
    expect(isRegularAdTool({slug,status:'live'},true)).toBe(false);
  });
  it('excludes missing, planned and variant tools', () => {
    expect(isRegularAdTool(null,true)).toBe(false);
    expect(isRegularAdTool({slug:'video-to-gif',status:'planned'},true)).toBe(false);
    expect(isRegularAdTool({slug:'video-to-gif',status:'live'},false)).toBe(false);
    expect(isRegularAdTool({slug:'video-to-gif',status:'live',isVariant:true},true)).toBe(false);
  });
});

describe('advertising CSP isolation and routing', () => {
  const application = config.headers.find(rule => rule.source.startsWith('/((?!ad-frame'));
  const isolated = config.headers.find(rule => rule.source.startsWith('/:frame('));
  const csp = rule => rule.headers.find(header => header.key === 'Content-Security-Policy').value;

  it('retains the application consent hash and does not allow vendor scripts', () => {
    expect(csp(application)).toContain("'sha256-fKZEcC922IMO+0G5BkycWTyqRY/A6lttqjgIVNaJfyU='");
    expect(csp(application)).not.toContain('quge5.com');
    expect(csp(application)).not.toContain('acscdn.com');
    expect(new RegExp('^' + application.source + '$').test('/ad-frame.html')).toBe(false);
    expect(new RegExp('^' + application.source + '$').test('/ad-frame')).toBe(false);
    expect(new RegExp('^' + application.source + '$').test('/tools/video-to-gif')).toBe(true);
  });

  it('blocks all ad scripts on the application-origin frame', () => {
    const policy = csp(isolated);
    expect(policy).toContain("script-src 'none';");
    expect(policy).not.toContain('https://acscdn.com');
    expect(policy).toContain('sandbox allow-scripts;');
    expect(policy).not.toContain('allow-same-origin');
    expect(policy).not.toContain('allow-popups');
    expect(policy).not.toContain("'unsafe-eval'");
    expect(policy).toContain("frame-ancestors 'self'");
  });

  it('preserves static ad-tool pages, account SPA access and API isolation', () => {
    const rules = config.rewrites.filter(rule => rule.destination === '/index.html');
    expect(rules.map(rule => rule.source)).toEqual(['/account']);
    const rule = rules[0];
    expect(rule.missing).toContainEqual({type:'host',value:'ads.orbitboard.in'});
    expect(rule.missing).toContainEqual({type:'host',value:'discover.orbitboard.in'});
    expect(existsSync('dist/tools/video-to-gif/index.html')).toBe(true);
    expect(existsSync('dist/404.html')).toBe(true);
  });
});

describe('dedicated advertising origin', () => {
  const host = 'ads.orbitboard.in';
  const rules = config.headers;
  const app = rules.find(r => r.source.startsWith('/((?!ad-frame'));
  const frame = rules.find(r => r.source.startsWith('/:frame(') && r.has?.some(h => h.type === 'host' && h.value === host));
  const policy = r => r.headers.find(h => h.key === 'Content-Security-Policy').value;
  it('allows the separate iframe without granting application scripts vendor access', () => {
    expect(policy(app)).toContain("frame-src 'self' https://ads.orbitboard.in");
    expect(policy(app)).not.toContain('6opo.com');
    expect(app.missing).toContainEqual({type:'host',value:host});
  });
  it('limits storage and the new connection to the dedicated frame', () => {
    expect(policy(frame)).toContain('connect-src https://acscdn.com https://rapidadexchange.com https://usrpubtrck.com/ut/hb.php;');
    expect(policy(app)).not.toContain('usrpubtrck.com');
    const heartbeatDirectives = policy(frame).split(';').filter(d => d.includes('usrpubtrck.com'));
    expect(heartbeatDirectives).toEqual([' connect-src https://acscdn.com https://rapidadexchange.com https://usrpubtrck.com/ut/hb.php']);
    expect(policy(frame)).toContain('worker-src blob:;');
    expect(policy(frame)).not.toContain('quge5.com');
    expect(policy(frame)).not.toContain('6opo.com');
    expect(policy(app)).not.toContain('rapidadexchange.com');
    expect(policy(frame)).toContain('sandbox allow-scripts allow-same-origin;');
    expect(policy(frame)).toContain('frame-ancestors https://orbitboard.in;');
    expect(policy(frame)).not.toContain('allow-popups');
    expect(policy(frame)).not.toContain('allow-top-navigation');
    expect(frame.headers.some(h => h.key === 'X-Frame-Options')).toBe(false);
  });
});
