// @vitest-environment node
import {it,expect,vi} from 'vitest';
import {createHmac} from 'node:crypto';
import production from '../cloudflare/production-worker.js';
import staging from '../cloudflare/staging-worker.js';
vi.mock('@supabase/supabase-js',()=>({createClient:()=>({})}));
const routes=['invoices','downloads','entitlement','razorpay-key','create-order','verify-payment','webhooks/razorpay','translate','moment-shares'];
for(const [worker,host,mode] of [[production,'orbitboard.in','live'],[staging,'orbitboard-worker.rajmohan4419.workers.dev','test']]){
  const env={PRODUCTION_ENABLED:'true',PRODUCTION_PAYMENTS_ENABLED:'true',STAGING_PAYMENT_STORE_ISOLATED:'true',STAGING_PAYMENTS_ENABLED:'true',
    RAZORPAY_KEY_ID:'rzp_'+mode+'_fixture',RAZORPAY_KEY_SECRET:'fixture',RAZORPAY_WEBHOOK_SECRET:'fixture',
    SUPABASE_URL:'https://a.invalid',SUPABASE_SERVICE_ROLE_KEY:'fixture',STAGING_PAYMENT_SUPABASE_URL:'https://b.invalid',STAGING_PAYMENT_SUPABASE_SERVICE_ROLE_KEY:'fixture'};
  const call=(path,init)=>worker.fetch(new Request('https://'+host+'/api/'+path,init),env);
  it.each(routes)(mode+' routes %s with either spelling',async path=>{
    const a=await call(path+'?a=1'),b=await call(path+'/?a=1');
    expect(b.status).toBe(a.status);
    expect([200,401,405]).toContain(a.status);
    expect(b.headers.get('Cache-Control')).toContain('no-store');
  });
  it(mode+' preserves signed bytes and blocks disabled passes',async()=>{
    const body='{ "event": "payment.failed" }';
    const headers={'content-type':'application/json','x-razorpay-signature':createHmac('sha256','fixture').update(body).digest('hex')};
    const send=payload=>call('webhooks/razorpay/?v=1',{method:'POST',headers,body:payload});
    expect((await send(body)).status).toBe(200);
    expect((await send(body+' ')).status).toBe(400);
    const res=await call('create-order/',{method:'POST',headers,body:JSON.stringify({planId:'pro_pass_90d'})});
    expect((await res.json()).error).toBe('pass_unavailable');
  });
}
