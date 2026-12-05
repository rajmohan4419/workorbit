import { describe, it, expect, vi } from 'vitest';
import worker, { serveDownloads } from '../cloudflare/staging-worker.js';
vi.mock('@supabase/supabase-js',()=>({createClient:vi.fn(()=>({}))}));
vi.mock('../api/downloads.js',()=>({handleDownloads:vi.fn()}));
const origin='https://orbitboard-worker.rajmohan4419.workers.dev';
const request=(options={})=>new Request(origin+'/api/downloads',options);
const env={SUPABASE_URL:'https://example.supabase.co',SUPABASE_SERVICE_ROLE_KEY:'test-only'};
describe('Cloudflare download boundary',()=>{
  it('returns JSON instead of SPA HTML for missing configuration and unmigrated APIs',async()=>{
    const response=await worker.fetch(request(),{});
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({error:'metering_unavailable'});
    const other=await worker.fetch(new Request(origin+'/api/create-order'),{});
    expect(other.status).toBe(503);
    expect(await other.json()).toEqual({error:'api_migration_pending'});
  });
  it('preserves the bearer token, body and response from the existing handler',async()=>{
    const handler=vi.fn(async(req,res)=>{
      expect(req.headers.authorization).toBe('Bearer test-token');
      expect(JSON.parse(req.body)).toEqual({format:'pdf'});
      res.writeHead(402,{'Content-Type':'application/json'});
      res.end(JSON.stringify({error:'pdf_credits_required'}));
    });
    const response=await serveDownloads(request({method:'POST',headers:{Authorization:'Bearer test-token','Content-Type':'application/json'},body:'{"format":"pdf"}'}),env,handler);
    expect(response.status).toBe(402);
    expect(response.headers.get('Cache-Control')).toBe('private, no-store');
    expect(await response.json()).toEqual({error:'pdf_credits_required'});
  });
  it('blocks foreign origins and oversized metadata before calling the handler',async()=>{
    const handler=vi.fn();
    expect((await serveDownloads(request({headers:{Origin:'https://other.example'}}),env,handler)).status).toBe(403);
    expect((await serveDownloads(request({method:'POST',headers:{'Content-Type':'application/json'},body:'x'.repeat(2049)}),env,handler)).status).toBe(400);
    expect(handler).not.toHaveBeenCalled();
  });
});
