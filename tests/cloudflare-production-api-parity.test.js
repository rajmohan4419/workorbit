// @vitest-environment node
import { describe, it, expect, vi } from 'vitest';
import { Buffer } from 'node:buffer';
import { createHmac } from 'node:crypto';
import worker,{serveInvoices,serveDownloads,serveEntitlement,servePayment,serveMoments} from '../cloudflare/production-worker.js';
import { handleDownloads } from '../api/downloads.js';
import { handleEntitlement } from '../api/entitlement.js';
import { handleTranslate } from '../api/translate.js';
import { handleMomentShares } from '../api/moment-shares.js';
import { createInvoiceHandler } from '../api/invoices.js';

const { admin, store }=vi.hoisted(()=>{
  const store={rows:{},calls:[]};
  const admin={
    auth:{getUser:async token=>({data:{user:token==='owner'?{id:'owner'}:null}})},
    from(table){
      const query={select(){return query;},eq(key,value){store.calls.push([table,key,value]);return query;},in(){return query;},gt(){return query;},order(){return query;},limit(){return query;},async maybeSingle(){return {data:store.rows[table]||null,error:null};},async insert(){return {error:null};}};
      return query;
    },
    async rpc(){return {data:{allowed:true,units_used:1,remaining:399},error:null};}
  };
  return {admin,store};
});
vi.mock('@supabase/supabase-js',()=>({createClient:()=>admin}));
const base='https://orbitboard.in';
const env={PRODUCTION_ENABLED:'true',PRODUCTION_PAYMENTS_ENABLED:'true',PRODUCTION_MOMENTS_ENABLED:'true',SUPABASE_URL:'https://example.supabase.co',SUPABASE_SERVICE_ROLE_KEY:'synthetic',RAZORPAY_KEY_ID:'rzp_live_synthetic123',RAZORPAY_KEY_SECRET:'synthetic',RAZORPAY_WEBHOOK_SECRET:'synthetic'};
const request=(path,method='GET',body,headers={})=>new Request(base+path,{method,headers:{...headers,...(body===undefined?{}:{'Content-Type':'application/json'})},...(body===undefined?{}:{body:JSON.stringify(body)})});
const auth={Authorization:'Bearer owner'};
const origin={Origin:base};
const routes=['/api/invoices','/api/downloads','/api/entitlement','/api/razorpay-key','/api/create-order','/api/verify-payment','/api/webhooks/razorpay','/api/translate','/api/moment-shares'];

describe('Production API parity: boundary and real shared handlers',()=>{
  it.each(routes)('rejects unsupported method and never returns SPA HTML: %s',async path=>{
    const response=await worker.fetch(request(path,'PUT'),env);
    expect(response.status).toBe(405);
    expect(response.headers.get('Content-Type')).toContain('application/json');
    expect(response.headers.get('Cache-Control')).toBe('private, no-store');
  });
  it.each(['/api/invoices','/api/downloads','/api/entitlement'])('requires an authenticated account: %s',async path=>{
    expect((await worker.fetch(request(path),env)).status).toBe(401);
  });
  it('preserves download balance response and authorization',async()=>{
    store.rows.usage_counters={units_used:1};
    store.rows.pdf_credit_accounts={purchased:400,used:1};
    const result=await serveDownloads(request('/api/downloads','GET',undefined,auth),env,handleDownloads);
    expect(result.status).toBe(200);
    expect((await result.json()).pdf).toEqual({purchased:400,used:1,remaining:399,pricePaise:25});
  });
  it('returns entitlement fields and expiry from the shared handler',async()=>{
    store.rows.user_subscriptions={plan_code:'pro_monthly',status:'active',current_period_end:'2099-01-01T00:00:00Z'};
    const response=await serveEntitlement(request('/api/entitlement','GET',undefined,auth),env,handleEntitlement);
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({plan:'pro_monthly',plan_code:'pro_monthly',expires_at:'2099-01-01T00:00:00Z'});
  });
  it('preserves invoice binary output, disposition and authenticated owner query',async()=>{
    const id='11111111-1111-4111-8111-111111111111';
    const bytes=Buffer.from('%PDF-1.4 synthetic');
    store.rows.invoice_snapshots={id,snapshot:{template:'original'},pdf_base64:bytes.toString('base64')};
    const response=await serveInvoices(request('/api/invoices?id='+id+'&download=1','GET',undefined,auth),env,createInvoiceHandler);
    expect(response.status).toBe(200);
    expect(response.headers.get('Content-Type')).toBe('application/pdf');
    expect(response.headers.get('Content-Disposition')).toContain(id);
    expect(Buffer.from(await response.arrayBuffer())).toEqual(bytes);
    expect(store.calls).toContainEqual(['invoice_snapshots','user_id','owner']);
  });
  it('exposes only the public checkout key',async()=>{
    const response=await worker.fetch(request('/api/razorpay-key'),env);
    expect(await response.json()).toEqual({key:env.RAZORPAY_KEY_ID});
  });
  it('rejects invalid payment signatures without contacting provider',async()=>{
    const response=await servePayment(request('/api/verify-payment','POST',{razorpay_order_id:'order_fake',razorpay_payment_id:'pay_fake',razorpay_signature:'invalid'},origin),env);
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({success:false,error:'Invalid payment signature'});
  });
  it('passes through signed webhook bytes and rejects a modified payload',async()=>{
    const body={event:'payment.failed'};
    const signature=createHmac('sha256','synthetic').update(JSON.stringify(body)).digest('hex');
    const headers={'x-razorpay-signature':signature};
    expect((await servePayment(request('/api/webhooks/razorpay','POST',body,headers),env)).status).toBe(200);
    expect((await servePayment(request('/api/webhooks/razorpay','POST',{event:'other'},headers),env)).status).toBe(400);
  });
  it('preserves English translation passthrough and invalid greeting validation',async()=>{
    const translation=await serveMoments(request('/api/translate','POST',{text:'Hello',target:'en'},origin),env,handleTranslate);
    expect(translation.status).toBe(200);
    expect(await translation.json()).toEqual({translatedText:'Hello'});
    const greeting=await serveMoments(request('/api/moment-shares','POST',{action:'invalid'},origin),env,handleMomentShares);
    expect(greeting.status).toBe(400);
  });
  it('blocks foreign origins, disabled payments and disabled Moments',async()=>{
    expect((await worker.fetch(request('/api/downloads','GET',undefined,{Origin:'https://foreign.example'}),env)).status).toBe(403);
    expect((await worker.fetch(request('/api/create-order','POST',{planId:'pro_pass_90d'},origin),{...env,PRODUCTION_PAYMENTS_ENABLED:'false'})).status).toBe(503);
    expect((await worker.fetch(request('/api/translate','POST',{text:'Hello',target:'en'},origin),{...env,PRODUCTION_MOMENTS_ENABLED:'false'})).status).toBe(503);
  });
});
