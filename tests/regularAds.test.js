import { existsSync } from 'node:fs';
import config from '../vercel.json';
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

  it('allows ad vendors only in a sandboxed frame with no same-origin or popup privileges', () => {
    const policy = csp(isolated);
    expect(policy).toContain('https://quge5.com');
    expect(policy).toContain('https://acscdn.com');
    expect(policy).toContain('sandbox allow-scripts;');
    expect(policy).not.toContain('allow-same-origin');
    expect(policy).not.toContain('allow-popups');
    expect(policy).not.toContain("'unsafe-eval'");
    expect(policy).toContain("frame-ancestors 'self'");
  });

  it('preserves static ad-tool pages, account SPA access and API isolation', () => {
    const rule = config.rewrites.find(rule => rule.destination === '/index.html');
    expect(rule.source).toBe('/account');
    expect(new RegExp('^' + rule.source + '$').test('/api/invoices')).toBe(false);
    expect(new RegExp('^' + rule.source + '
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
    expect(policy(frame)).toContain('connect-src https://quge5.com https://acscdn.com https://6opo.com;');
    expect(policy(frame)).toContain('sandbox allow-scripts allow-same-origin;');
    expect(policy(frame)).toContain('frame-ancestors https://orbitboard.in;');
    expect(policy(frame)).not.toContain('allow-popups');
    expect(policy(frame)).not.toContain('allow-top-navigation');
    expect(frame.headers.some(h => h.key === 'X-Frame-Options')).toBe(false);
  });
});
).test('/account')).toBe(true);
    expect(new RegExp('^' + rule.source + '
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
    expect(policy(frame)).toContain('connect-src https://quge5.com https://acscdn.com https://6opo.com;');
    expect(policy(frame)).toContain('sandbox allow-scripts allow-same-origin;');
    expect(policy(frame)).toContain('frame-ancestors https://orbitboard.in;');
    expect(policy(frame)).not.toContain('allow-popups');
    expect(policy(frame)).not.toContain('allow-top-navigation');
    expect(frame.headers.some(h => h.key === 'X-Frame-Options')).toBe(false);
  });
});
).test('/tools/video-to-gif')).toBe(false);
    expect(new RegExp('^' + rule.source + '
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
    expect(policy(frame)).toContain('connect-src https://quge5.com https://acscdn.com https://6opo.com;');
    expect(policy(frame)).toContain('sandbox allow-scripts allow-same-origin;');
    expect(policy(frame)).toContain('frame-ancestors https://orbitboard.in;');
    expect(policy(frame)).not.toContain('allow-popups');
    expect(policy(frame)).not.toContain('allow-top-navigation');
    expect(frame.headers.some(h => h.key === 'X-Frame-Options')).toBe(false);
  });
});
).test('/tools/unknown-route')).toBe(false);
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
    expect(policy(frame)).toContain('connect-src https://quge5.com https://acscdn.com https://6opo.com;');
    expect(policy(frame)).toContain('sandbox allow-scripts allow-same-origin;');
    expect(policy(frame)).toContain('frame-ancestors https://orbitboard.in;');
    expect(policy(frame)).not.toContain('allow-popups');
    expect(policy(frame)).not.toContain('allow-top-navigation');
    expect(frame.headers.some(h => h.key === 'X-Frame-Options')).toBe(false);
  });
});
