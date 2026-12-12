// @vitest-environment node
import { describe, it, expect, vi } from 'vitest';
import { createHmac } from 'node:crypto';
import { Buffer } from 'node:buffer';
import worker, { servePayment } from '../cloudflare/production-worker.js';
import { handleRazorpayWebhook } from '../api/webhooks/razorpay.js';
vi.mock('@supabase/supabase-js',()=>({createClient:vi.fn(()=>({}))}));

const env={PASS_FULFILMENT_ENABLED:'true',PRODUCTION_PAYMENTS_ENABLED:'true',SUPABASE_URL:'https://example.supabase.co',SUPABASE_SERVICE_ROLE_KEY:'synthetic',RAZORPAY_KEY_ID:'rzp_live_synthetic123',RAZORPAY_KEY_SECRET:'synthetic',RAZORPAY_WEBHOOK_SECRET:'synthetic'};
const post=(path,body)=>new Request('https://orbitboard.in'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
describe('Production payment boundary',()=>{
  it('never activates the disabled Worker',async()=>{
    expect((await worker.fetch(post('/api/create-order',{planId:'pro_pass_90d'}),env)).status).toBe(503);
  });
  it('allows one-time planId orders but blocks recurring checkout and verification',async()=>{
    const handler=vi.fn(async(req,res,deps)=>{
      expect(req.body).toEqual({planId:'pro_pass_90d'});
      expect(deps.env.SUBSCRIPTION_CHECKOUT_DISABLED).toBe('true');
      expect(deps.env.PASS_FULFILMENT_ENABLED).toBe('true');
      res.writeHead(200);res.end('{"accepted":true}');
    });
    expect((await servePayment(post('/api/create-order',{planId:'pro_pass_90d'}),env,handler)).status).toBe(200);
    for(const body of [{planCode:'pro_monthly'},{plan_code:'pro_monthly'}]){
      expect((await servePayment(post('/api/create-order',body),env,handler)).status).toBe(503);
    }
    expect((await servePayment(post('/api/verify-payment',{razorpay_subscription_id:'sub_fake'}),env,handler)).status).toBe(503);
    expect((await servePayment(post('/api/create-order',{planId:'pro_pass_90d'}),{...env,PRODUCTION_PAYMENTS_ENABLED:'false'},handler)).status).toBe(503);
    expect(handler).toHaveBeenCalledOnce();
  });
});

describe('Signed pass webhook',()=>{
  const order={razorpay_order_id:'order_fake',amount_paise:4900,currency:'INR',status:'created',plan_id:'pro_pass_90d',product_id:'orbitboard-pro',user_id:'user_fake',purchase_type:null};
  function makeAdmin(row){
    const rpc=vi.fn(async()=>({error:null}));
    const insert=vi.fn(async()=>({error:null}));
    const admin={rpc,from(table){
      if(table==='payments')return {insert};
      return {select(){return {eq(){return {async maybeSingle(){return {data:row,error:null};}};}};},
      update(){return {eq(){return {neq(){return {async select(){return {data:[row],error:null};}};}};}};}};
    }};
    return {admin,rpc,insert};
  }
  async function deliver(row,flags,valid=true){
    const {admin,rpc,insert}=makeAdmin(row);
    const body=Buffer.from(JSON.stringify({event:'payment.captured',payload:{payment:{entity:{id:'pay_fake',order_id:'order_fake',status:'captured',amount:4900,currency:'INR'}}}}));
    const sig=valid?createHmac('sha256','synthetic').update(body).digest('hex'):'invalid';
    let status;
    await handleRazorpayWebhook({method:'POST',headers:{'x-razorpay-signature':sig},async *[Symbol.asyncIterator](){yield body;}},{writeHead(code){status=code;},end(){}},{adminFactory:()=>admin,env:{RAZORPAY_WEBHOOK_SECRET:'synthetic',SUBSCRIPTION_CHECKOUT_DISABLED:'true',...flags}});
    return {status,rpc,insert};
  }
  it('grants one-time passes only with explicit opt-in',async()=>{
    const allowed=await deliver(order,{PASS_FULFILMENT_ENABLED:'true'});
    expect(allowed.status).toBe(200);
    expect(allowed.rpc).toHaveBeenCalledWith('grant_pass',{p_user:'user_fake',p_plan_id:'pro_pass_90d',p_payment_id:'pay_fake',p_source:'webhook'});
    const blocked=await deliver(order,{});
    expect(blocked.status).toBe(503);
    expect(blocked.insert).not.toHaveBeenCalled();
  });
  it('still blocks subscription orders and invalid signatures',async()=>{
    const sub=await deliver({...order,purchase_type:'subscription_initial'},{PASS_FULFILMENT_ENABLED:'true'});
    expect(sub.status).toBe(503);
    expect(sub.rpc).not.toHaveBeenCalled();
    const bad=await deliver(order,{PASS_FULFILMENT_ENABLED:'true'},false);
    expect(bad.status).toBe(400);
    expect(bad.insert).not.toHaveBeenCalled();
  });
});
