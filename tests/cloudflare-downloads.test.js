import { describe, it, expect, vi } from 'vitest';
import { createHmac } from 'node:crypto';
import worker, { serveDownloads, serveEntitlement, servePayment, serveMoments } from '../cloudflare/staging-worker.js';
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
    const other=await worker.fetch(new Request(origin+'/api/not-migrated'),{});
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

describe('Cloudflare entitlement and checkout key boundary',()=>{
  const endpoint=origin+'/api/entitlement';
  it('rejects unauthenticated and cross-origin entitlement requests',async()=>{
    expect((await worker.fetch(new Request(endpoint),env)).status).toBe(401);
    expect((await worker.fetch(new Request(endpoint,{headers:{Origin:'https://other.example'}}),env)).status).toBe(403);
    expect((await worker.fetch(new Request(endpoint,{headers:{Authorization:'Bearer test-token'}}),{})).status).toBe(503);
  });
  it('passes authenticated entitlement requests to the existing handler',async()=>{
    const handler=vi.fn(async(req,res,adminFactory)=>{
      expect(req.headers.authorization).toBe('Bearer test-token');
      expect(adminFactory()).toBeTruthy();
      res.writeHead(200,{'Content-Type':'application/json'});
      res.end(JSON.stringify({plan:'pro_monthly'}));
    });
    const response=await serveEntitlement(new Request(endpoint,{headers:{Authorization:'Bearer test-token'}}),env,handler);
    expect(response.status).toBe(200);
    expect(response.headers.get('Cache-Control')).toBe('private, no-store');
    expect(await response.json()).toEqual({plan:'pro_monthly'});
  });
  it('exposes only the configured public Razorpay key',async()=>{
    const endpoint=origin+'/api/razorpay-key';
    expect((await worker.fetch(new Request(endpoint),{})).status).toBe(503);
    const response=await worker.fetch(new Request(endpoint),{RAZORPAY_KEY_ID:'rzp_test_example123',RAZORPAY_KEY_SECRET:'private'});
    expect(await response.json()).toEqual({key:'rzp_test_example123'});
    expect(response.headers.get('Cache-Control')).toBe('private, no-store');
    expect((await worker.fetch(new Request(endpoint,{method:'POST'}),env)).status).toBe(405);
  });
});

describe('Cloudflare payment boundary',()=>{
  const isolated={...env,STAGING_PAYMENTS_ENABLED:'true',STAGING_PAYMENT_STORE_ISOLATED:'true',STAGING_PAYMENT_SUPABASE_URL:'https://isolated.example',STAGING_PAYMENT_SUPABASE_SERVICE_ROLE_KEY:'test-only',RAZORPAY_KEY_ID:'rzp_test_example123',RAZORPAY_KEY_SECRET:'test-only',RAZORPAY_WEBHOOK_SECRET:'test-only'};
  const post=(path,body)=>new Request(origin+path,{method:'POST',headers:{'Content-Type':'application/json'},body});
  it('fails closed for absent configuration, live keys and shared data stores',async()=>{
    const handler=vi.fn();
    for(const config of [{}, {...isolated,RAZORPAY_KEY_ID:'rzp_live_example123'}, {...isolated,STAGING_PAYMENT_SUPABASE_URL:env.SUPABASE_URL}]){
      expect((await servePayment(post('/api/create-order','{}'),config,handler)).status).toBe(503);
    }
    expect(handler).not.toHaveBeenCalled();
  });
  it('preserves exact raw webhook bytes and signature headers',async()=>{
    const raw='{ "event": "payment.captured", "message": "é" }';
    const handler=vi.fn(async(req,res)=>{
      const chunks=[];
      for await(const chunk of req)chunks.push(chunk);
      expect(new TextDecoder().decode(chunks[0])).toBe(raw);
      expect(req.headers['x-razorpay-signature']).toBe('test-signature');
      expect(req.body).toBeUndefined();
      res.writeHead(200);res.end('{"received":true}');
    });
    const request=new Request(origin+'/api/webhooks/razorpay',{method:'POST',headers:{'Content-Type':'application/json','x-razorpay-signature':'test-signature'},body:raw});
    expect((await servePayment(request,isolated,handler)).status).toBe(200);
    expect(handler).toHaveBeenCalledOnce();
  });
  it('authenticates and ignores subscription lifecycle webhooks while checkout is disabled',async()=>{
    for(const event of ['subscription.activated','subscription.charged','subscription.cancelled','subscription.halted']){
      const body=JSON.stringify({event,payload:{subscription:{entity:{id:'sub_test'}}}});
      const signature=createHmac('sha256',isolated.RAZORPAY_WEBHOOK_SECRET).update(body).digest('hex');
      const makeRequest=sig=>new Request(origin+'/api/webhooks/razorpay',{method:'POST',headers:{'Content-Type':'application/json','x-razorpay-signature':sig},body});
      const response=await servePayment(makeRequest(signature),isolated);
      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({received:true,accepted:false,ignored:'subscription_checkout_disabled'});
      expect((await servePayment(makeRequest('bad-signature'),isolated)).status).toBe(400);
    }
  });
  it('blocks unvalidated subscription and pass requests before invoking payment handlers',async()=>{
    const handler=vi.fn();
    for(const body of [{planId:'test_plan'},{planCode:'pro_monthly'},{plan_code:'pro_monthly'}]){
      const result=await servePayment(post('/api/create-order',JSON.stringify(body)),isolated,handler);
      expect(result.status).toBe(503);
      expect(await result.json()).toEqual({error:body.planId?'pass_unavailable':'subscription_uat_disabled'});
    }
    const verify=await servePayment(post('/api/verify-payment',JSON.stringify({razorpay_subscription_id:'sub_test'})),isolated,handler);
    expect(verify.status).toBe(503);
    expect(await verify.json()).toEqual({error:'subscription_uat_disabled'});
    expect(handler).not.toHaveBeenCalled();
  });
  it('passes parsed checkout input without granting payment itself',async()=>{
    const handler=vi.fn(async(req,res,deps)=>{
      expect(req.body).toEqual({purchaseType:'pdf_topup',amount:100});
      expect(deps.adminFactory()).toBeTruthy();
      res.writeHead(400);res.end('{"error":"test rejection"}');
    });
    expect((await servePayment(post('/api/create-order','{"purchaseType":"pdf_topup","amount":100}'),isolated,handler)).status).toBe(400);
    expect((await servePayment(post('/api/create-order','x'.repeat(65537)),isolated,handler)).status).toBe(413);
    expect(handler).toHaveBeenCalledOnce();
  });
});

describe('Cloudflare Moments boundary',()=>{
  const isolated={...env,STAGING_MOMENTS_ENABLED:'true',STAGING_MOMENTS_SUPABASE_URL:'https://isolated.example',STAGING_MOMENTS_SUPABASE_SERVICE_ROLE_KEY:'test-only'};
  const request=(headers={})=>new Request(origin+'/api/moment-shares',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json',...headers},body:'{"action":"read"}'});
  it('rejects production storage and cross-origin requests',async()=>{
    const handler=vi.fn();
    expect((await serveMoments(request(),env,handler)).status).toBe(503);
    expect((await serveMoments(request(),{...isolated,STAGING_MOMENTS_SUPABASE_URL:env.SUPABASE_URL},handler)).status).toBe(503);
    expect((await serveMoments(request({Origin:'https://foreign.example'}),isolated,handler)).status).toBe(403);
    expect(handler).not.toHaveBeenCalled();
  });
  it('preserves response status, JSON and trusted edge IP',async()=>{
    const handler=vi.fn(async(req,res)=>{
      expect(req.headers.host).toBe(new URL(origin).host);
      expect(req.headers['x-forwarded-proto']).toBe('https');
      expect(req.headers['x-vercel-forwarded-for']).toBeUndefined();
      expect(req.headers['x-forwarded-for']).toBe('203.0.113.1');
      expect(req.body).toEqual({action:'read'});
      return res.setHeader('Retry-After','60').status(429).json({error:'rate limited'});
    });
    const result=await serveMoments(request({'CF-Connecting-IP':'203.0.113.1','x-vercel-forwarded-for':'192.0.2.1'}),isolated,handler);
    expect(result.status).toBe(429);
    expect(result.headers.get('Retry-After')).toBe('60');
    expect(await result.json()).toEqual({error:'rate limited'});
  });
});
