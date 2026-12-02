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

  it('preserves the existing SPA and API routing contract', () => {
    const rule = config.rewrites.find(rule => rule.destination === '/index.html');
    expect(rule.source).toBe('/((?!api/).*)');
    expect(new RegExp('^' + rule.source + '$').test('/api/invoices')).toBe(false);
    expect(new RegExp('^' + rule.source + '$').test('/tools/video-to-gif')).toBe(true);
  });
});
