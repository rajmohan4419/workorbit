import { handleTranslate } from '../api/translate.js';
import { handleMomentShares } from '../api/moment-shares.js';
import { Buffer } from 'node:buffer';
import Razorpay from 'razorpay';
import { handleCreateOrder } from '../api/create-order.js';
import { handleVerifyPayment } from '../api/verify-payment.js';
import { handleRazorpayWebhook } from '../api/webhooks/razorpay.js';
import config from '../vercel.json';
import { createClient } from '@supabase/supabase-js';
import { handleEntitlement } from '../api/entitlement.js';
import { handleDownloads } from '../api/downloads.js';
import { createInvoiceHandler } from '../api/invoices.js';
import regularFont from '../src/assets/invoice-fonts/inter-regular.woff';
import boldFont from '../src/assets/invoice-fonts/inter-bold.woff';

const mainHeaders = config.headers[0].headers;
const MAX_BODY_BYTES = 2048;
const PRODUCTION_HOST = 'orbitboard.in';

function protect(response) {
  const headers = new Headers(response.headers);
  for (const {key,value} of mainHeaders) headers.set(key,value);
  // API responses must never be indexed.
  headers.set('X-Robots-Tag','noindex, nofollow');
  headers.set('Cache-Control','private, no-store');
  return new Response(response.body,{status:response.status,statusText:response.statusText,headers});
}

function json(error, status) {
  return protect(Response.json({error},{status}));
}

// Bound the request before parsing; no generated PDF contents are accepted.
async function readSmallBody(request, maxBytes=MAX_BODY_BYTES) {
  if (!request.body) return '';
  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let size=0, body='';
  try {
    for (;;) {
      const {done,value}=await reader.read();
      if(done) return body+decoder.decode();
      size+=value.byteLength;
      if(size>maxBytes) {
        await reader.cancel();
        throw new RangeError('Request body too large');
      }
      body+=decoder.decode(value,{stream:true});
    }
  } finally {reader.releaseLock();}
}

// Adapt the Fetch request to the existing authenticated Vercel handler.
// The same RPCs, bearer validation, ownership, and idempotency rules remain.
export async function serveDownloads(request, env, handler=handleDownloads) {
  const origin = request.headers.get('Origin');
  if(origin && origin!==new URL(request.url).origin) return json('origin_not_allowed',403);
  if(!['GET','POST','OPTIONS'].includes(request.method)) return json('method_not_allowed',405);
  if(request.method==='OPTIONS') return protect(new Response(null,{status:204}));
  if(!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) return json('metering_unavailable',503);
  let body;
  if(request.method==='POST') {
    if(request.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase()!=='application/json') return json('json_required',415);
    try {body=await readSmallBody(request);} catch {return json('invalid_download_request',400);}
  }
  try {
    const admin=createClient(env.SUPABASE_URL,env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
    let status=500, headers=new Headers(), output=null, ended=false;
    const req={method:request.method,headers:Object.fromEntries(request.headers),body};
    const res={
      writeHead(code,values={}) {status=code; headers=new Headers(values);},
      end(value) {output=value??null;ended=true;}
    };
    await handler(req,res,()=>admin);
    if(!ended) return json('metering_unavailable',503);
    headers.delete('Access-Control-Allow-Origin');
    headers.delete('Access-Control-Allow-Methods');
    headers.delete('Access-Control-Allow-Headers');
    headers.set('Content-Type','application/json');
    return protect(new Response([204,205,304].includes(status)?null:output,{status,headers}));
  } catch {return json('metering_unavailable',503);}
}

export async function serveInvoices(request, env, handlerFactory=createInvoiceHandler) {
  const origin=request.headers.get('Origin');
  if(origin && origin!==new URL(request.url).origin) return json('origin_not_allowed',403);
  if(!['GET','POST','OPTIONS'].includes(request.method)) return json('method_not_allowed',405);
  if(request.method==='OPTIONS') return protect(new Response(null,{status:204}));
  if(!/^Bearer\s+\S+$/i.test(request.headers.get('Authorization')||'')) return json('sign_in_required',401);
  if(!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) return json('invoice_storage_unavailable',503);
  let body;
  if(request.method==='POST'){
    if(request.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase()!=='application/json') return json('json_required',415);
    try {body=JSON.parse(await readSmallBody(request,2000000));} catch {return json('invalid_invoice_request',400);}
    if(!body || typeof body!=='object' || Array.isArray(body)) return json('invalid_invoice_request',400);
  }
  try {
    const admin=createClient(env.SUPABASE_URL,env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
    const handler=handlerFactory({adminClient:()=>admin,loadFonts:async()=>({regular:new Uint8Array(regularFont),bold:new Uint8Array(boldFont)})});
    let status=500,headers=new Headers(),output=null,ended=false;
    await handler({method:request.method,url:request.url,headers:Object.fromEntries(request.headers),body},{
      writeHead(code,values={}){status=code;headers=new Headers(values);},
      end(value){output=value??null;ended=true;}
    });
    if(!ended)return json('invoice_storage_unavailable',503);
    for(const name of ['Access-Control-Allow-Origin','Access-Control-Allow-Methods','Access-Control-Allow-Headers'])headers.delete(name);
    return protect(new Response([204,205,304].includes(status)?null:output,{status,headers}));
  } catch {return json('invoice_storage_unavailable',503);}
}

export async function serveEntitlement(request, env, handler=handleEntitlement) {
  const origin=request.headers.get('Origin');
  if(origin && origin!==new URL(request.url).origin) return json('origin_not_allowed',403);
  if(!['GET','OPTIONS'].includes(request.method)) return json('method_not_allowed',405);
  if(request.method==='OPTIONS') return protect(new Response(null,{status:204}));
  if(!/^Bearer\s+\S+$/i.test(request.headers.get('Authorization')||'')) return json('sign_in_required',401);
  if(!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) return json('entitlement_unavailable',503);
  try {
    const admin=createClient(env.SUPABASE_URL,env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
    let status=500,headers=new Headers(),output=null,ended=false;
    await handler({method:request.method,headers:Object.fromEntries(request.headers)},{
      writeHead(code,values={}){status=code;headers=new Headers(values);},
      end(value){output=value??null;ended=true;}
    },()=>admin);
    if(!ended)return json('entitlement_unavailable',503);
    for(const name of ['Access-Control-Allow-Origin','Access-Control-Allow-Methods','Access-Control-Allow-Headers'])headers.delete(name);
    headers.set('Content-Type','application/json');
    return protect(new Response([204,205,304].includes(status)?null:output,{status,headers}));
  } catch {return json('entitlement_unavailable',503);}
}

export function serveRazorpayKey(request, env) {
  const origin=request.headers.get('Origin');
  if(origin && origin!==new URL(request.url).origin) return json('origin_not_allowed',403);
  if(!['GET','OPTIONS'].includes(request.method)) return json('method_not_allowed',405);
  if(request.method==='OPTIONS') return protect(new Response(null,{status:204}));
  const key=env.RAZORPAY_KEY_ID;
  if(typeof key!=='string'||!/^rzp_live_[A-Za-z0-9]+$/.test(key)) return json('razorpay_key_unavailable',503);
  return protect(Response.json({key}));
}


const paymentRoutes = new Map([
  ['/api/create-order',handleCreateOrder],
  ['/api/verify-payment',handleVerifyPayment],
  ['/api/webhooks/razorpay',handleRazorpayWebhook],
]);

async function readRawBytes(request, maxBytes=65536) {
  if (!request.body) return new Uint8Array();
  const reader=request.body.getReader();
  const chunks=[];
  let size=0;
  try {
    for (;;) {
      const {done,value}=await reader.read();
      if(done) break;
      size+=value.byteLength;
      if(size>maxBytes){await reader.cancel();throw new RangeError('Request body too large');}
      chunks.push(value);
    }
  } finally {reader.releaseLock();}
  const bytes=new Uint8Array(size);
  let offset=0;
  for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.byteLength;}
  return bytes;
}

export async function servePayment(request, env, handler=paymentRoutes.get(new URL(request.url).pathname)) {
  const url=new URL(request.url);
  const webhook=url.pathname==='/api/webhooks/razorpay';
  if(!handler)return json('api_migration_pending',503);
  const origin=request.headers.get('Origin');
  if(origin && origin!==url.origin)return json('origin_not_allowed',403);
  if(!webhook && request.method==='OPTIONS')return protect(new Response(null,{status:204}));
  if(request.method!=='POST')return json('method_not_allowed',405);
  // Live payment processing requires an explicit production enable flag and live credentials.
  if(env.PRODUCTION_PAYMENTS_ENABLED!=='true'||
    !/^rzp_live_[A-Za-z0-9]+$/.test(env.RAZORPAY_KEY_ID||'')||!env.RAZORPAY_KEY_SECRET||
    !env.SUPABASE_URL||!env.SUPABASE_SERVICE_ROLE_KEY||
    (webhook&&!env.RAZORPAY_WEBHOOK_SECRET))return json('production_payments_unavailable',503);
  if(request.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase()!=='application/json')return json('json_required',415);
  let bytes,body;
  try {
    bytes=await readRawBytes(request);
    if(!webhook){
      body=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
      if(!body||typeof body!=='object'||Array.isArray(body))return json('invalid_payment_request',400);
      // One-time passes use planId; recurring subscriptions use planCode or plan_code.
      // Keep recurring checkout blocked independently of one-time purchases.
      if(url.pathname==='/api/create-order' && (body.planCode!==undefined || body.plan_code!==undefined))return json('subscription_uat_disabled',503);
      if(url.pathname==='/api/create-order' && body.planId!==undefined &&
        (env.PASS_FULFILMENT_ENABLED!=='true' || body.planId!=='pro_pass_90d'))return json('pass_unavailable',503);
      if(url.pathname==='/api/verify-payment' && body.razorpay_subscription_id!==undefined)return json('subscription_uat_disabled',503);
    }
  } catch(error){return json('invalid_payment_request',error instanceof RangeError?413:400);}
  try {
    const admin=createClient(env.SUPABASE_URL,env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
    const headers=Object.fromEntries(request.headers);
    const req={method:request.method,url:request.url,headers,body,async *[Symbol.asyncIterator](){yield Buffer.from(bytes);}};
    let status=500,outHeaders=new Headers(),output=null,ended=false;
    await handler(req,{
      writeHead(code,values={}){status=code;outHeaders=new Headers(values);},
      end(value){output=value??null;ended=true;}
    },{adminFactory:()=>admin,razorpayFactory:()=>new Razorpay({key_id:env.RAZORPAY_KEY_ID,key_secret:env.RAZORPAY_KEY_SECRET}),env:{...env,SUBSCRIPTION_CHECKOUT_DISABLED:'true'}});
    if(!ended)return json('payment_unavailable',503);
    for(const name of ['Access-Control-Allow-Origin','Access-Control-Allow-Methods','Access-Control-Allow-Headers'])outHeaders.delete(name);
    outHeaders.set('Content-Type','application/json');
    return protect(new Response([204,205,304].includes(status)?null:output,{status,headers:outHeaders}));
  } catch {return json('payment_unavailable',503);}
}


const momentsRoutes=new Map([
  ['/api/translate',handleTranslate],
  ['/api/moment-shares',handleMomentShares],
]);

export async function serveMoments(request,env,handler=momentsRoutes.get(new URL(request.url).pathname)) {
  const url=new URL(request.url);
  if(!handler)return json('api_migration_pending',503);
  if(request.method!=='POST')return json('method_not_allowed',405);
  if(request.headers.get('Origin')!==url.origin)return json('origin_not_allowed',403);
  if(request.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase()!=='application/json')return json('json_required',415);
  let body;
  try{
    body=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(await readRawBytes(request,65536)));
    if(!body||typeof body!=='object'||Array.isArray(body))return json('invalid_moments_request',400);
  }catch(error){return json('invalid_moments_request',error instanceof RangeError?413:400);}
  // Production Moments processing is independently gated.
  if(env.PRODUCTION_MOMENTS_ENABLED!=='true'||!env.SUPABASE_URL||!env.SUPABASE_SERVICE_ROLE_KEY)return json('production_moments_unavailable',503);
  try{
    const admin=createClient(env.SUPABASE_URL,env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
    const headers=Object.fromEntries(request.headers);
    // Only trust the edge-provided client address; discard caller-supplied forwarding headers.
    delete headers['x-vercel-forwarded-for'];delete headers['x-real-ip'];delete headers['x-forwarded-for'];
    headers['x-forwarded-for']=request.headers.get('CF-Connecting-IP')||'unknown';
    headers.host=url.host;headers['x-forwarded-proto']=url.protocol.slice(0,-1);
    let status=500,output=null,ended=false;
    const outHeaders=new Headers({'Content-Type':'application/json'});
    const res={
      setHeader(name,value){outHeaders.set(name,value);return res;},
      status(code){status=code;return res;},
      json(value){output=JSON.stringify(value);ended=true;return res;}
    };
    await handler({method:request.method,url:request.url,headers,body},res,{adminFactory:()=>admin,env:{GOOGLE_TRANSLATE_API_KEY:env.GOOGLE_TRANSLATE_API_KEY}});
    if(!ended)return json('moments_unavailable',503);
    return protect(new Response([204,205,304].includes(status)?null:output,{status,headers:outHeaders}));
  }catch{return json('moments_unavailable',503);}
}

// Production is deliberately disabled until a separately approved cutover.
function assetHeaders(response, pathname) {
  const headers = new Headers(response.headers);
  for (const {key,value} of mainHeaders) headers.set(key,value);
  for (const rule of config.headers) {
    const source=rule.source;
    if (source==='/moments/shared' && pathname===source ||
      source.startsWith('/:hidden(') && /^\/(market-lab|business|business-portal)(\/|$)/.test(pathname) ||
      source.startsWith('/tools/:slug(') && new RegExp('^/tools/'+source.slice('/tools/:slug'.length)+'/?$').test(pathname)) {
      for (const {key,value} of rule.headers) headers.set(key,value);
    }
  }
  // Normalize only for policy matching; preserve the requested asset URL.
  const normalized=pathname.replace(/\/+$/,'')||'/';
  if (normalized==='/account'||normalized.startsWith('/account/')||normalized==='/moments'||normalized.startsWith('/moments/')) {
    headers.set('Cache-Control','private, no-store');
    if(normalized==='/account'||normalized.startsWith('/account/')||normalized==='/moments/shared') headers.set('X-Robots-Tag','noindex, nofollow');
  }
  if(response.status===404) headers.set('X-Robots-Tag','noindex, follow');
  return new Response(response.body,{status:response.status,statusText:response.statusText,headers});
}

export default {
  async fetch(request, env) {
    const url=new URL(request.url);
    // Normalize internally so payment signatures, POST bodies and query strings survive.
    if (/^\/api\/(?:[^/]+\/)+$/.test(url.pathname)) {
      url.pathname=url.pathname.slice(0,-1);
      request=new Request(url,request);
    }
    if(env.PRODUCTION_ENABLED!=='true') return json('production_disabled',503);
    if(url.hostname==='www.orbitboard.in') {
      url.hostname=PRODUCTION_HOST;
      return Response.redirect(url.toString(),308);
    }
    if(url.hostname!==PRODUCTION_HOST) return json('host_not_allowed',403);
    const path=url.pathname;
    if(path==='/api/invoices') return serveInvoices(request,env);
    if(path==='/api/downloads') return serveDownloads(request,env);
    if(path==='/api/entitlement') return serveEntitlement(request,env);
    if(path==='/api/razorpay-key') {
      if(env.PRODUCTION_PAYMENTS_ENABLED!=='true') return json('production_payments_unavailable',503);
      return serveRazorpayKey(request,env);
    }
    if(paymentRoutes.has(path)) return servePayment(request,env);
    if(momentsRoutes.has(path)) return serveMoments(request,env);
    if(path==='/api'||path.startsWith('/api/')) return json('api_migration_pending',503);
    if(!['GET','HEAD'].includes(request.method)) return json('method_not_allowed',405);
    // Ad subdomains remain on their existing origin until independently validated.
    if(/^\/(ad-frame|ad-discovery)(\.html|\.js)?\/?$/.test(path)) return json('ad_route_not_migrated',404);
    const redirect=config.redirects.find(rule=>!rule.has&&rule.source===path);
    if(redirect) {url.pathname=redirect.destination;return Response.redirect(url.toString(),redirect.permanent?308:307);}
    if(path==='/account'||path==='/account/'||path==='/moments'||path.startsWith('/moments/')) url.pathname='/';
    return assetHeaders(await env.ASSETS.fetch(new Request(url,request)),path);
  }
};
