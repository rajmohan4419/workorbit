// @vitest-environment node
import { describe, it, expect, vi } from 'vitest';
import worker from '../cloudflare/production-worker.js';
import config from '../vercel.json';

const base='https://orbitboard.in';
const env=(status=200)=>({PRODUCTION_ENABLED:'true',ASSETS:{fetch:vi.fn(async()=>new Response('fixture',{status,headers:{'Cache-Control':'public, max-age=3600'}}))}});
describe('Production SEO and security response policy',()=>{
  it('preserves all existing main-origin security headers and allows required checkout and Supabase origins',async()=>{
    const response=await worker.fetch(new Request(base+'/'),env());
    for(const {key,value} of config.headers[0].headers) expect(response.headers.get(key)).toBe(value);
    const csp=response.headers.get('Content-Security-Policy');
    expect(csp).toContain('https://checkout.razorpay.com');
    expect(csp).toContain('https://*.supabase.co');
    expect(csp).toContain('https://ads.orbitboard.in');
    expect(csp).not.toMatch(/script-src[^;]*'unsafe-inline'/);
    expect(response.headers.get('X-Robots-Tag')).toBeNull();
  });
  it.each(['/account','/account/','/moments/shared','/moments/shared/'])('protects private route %s',async(path)=>{
    const response=await worker.fetch(new Request(base+path),env());
    expect(response.headers.get('Cache-Control')).toBe('private, no-store');
    expect(response.headers.get('X-Robots-Tag')).toBe('noindex, nofollow');
  });
  it('keeps Moments root uncached without blanket noindex',async()=>{
    const response=await worker.fetch(new Request(base+'/moments'),env());
    expect(response.headers.get('Cache-Control')).toBe('private, no-store');
    expect(response.headers.get('X-Robots-Tag')).toBeNull();
  });
  it('preserves selective noindex and 404 status',async()=>{
    expect((await worker.fetch(new Request(base+'/tools/json-validator'),env())).headers.get('X-Robots-Tag')).toBe('noindex, follow');
    const response=await worker.fetch(new Request(base+'/unknown'),env(404));
    expect(response.status).toBe(404);
    expect(response.headers.get('X-Robots-Tag')).toBe('noindex, follow');
  });
  it('protects API failures and does not expose the assets fallback',async()=>{
    const e=env();
    const response=await worker.fetch(new Request(base+'/api/unknown'),e);
    expect(response.status).toBe(503);
    expect(response.headers.get('Cache-Control')).toBe('private, no-store');
    expect(response.headers.get('X-Robots-Tag')).toBe('noindex, nofollow');
    expect(e.ASSETS.fetch).not.toHaveBeenCalled();
  });
  it('preserves redirects and rejects foreign hosts',async()=>{
    const e=env();
    expect((await worker.fetch(new Request('https://www.orbitboard.in/tools/emi?q=1'),e)).headers.get('Location')).toBe(base+'/tools/emi?q=1');
    const legacy=await worker.fetch(new Request(base+'/tools/loan-emi-calculator'),e);
    expect(legacy.status).toBe(308);
    expect(legacy.headers.get('Location')).toBe(base+'/tools/emi');
    expect((await worker.fetch(new Request('https://foreign.example/'),e)).status).toBe(403);
    expect(e.ASSETS.fetch).not.toHaveBeenCalled();
  });
});
