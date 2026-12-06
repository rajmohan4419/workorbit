import config from '../vercel.json';
import { createClient } from '@supabase/supabase-js';
import { handleEntitlement } from '../api/entitlement.js';
import { handleDownloads } from '../api/downloads.js';
import { createInvoiceHandler } from '../api/invoices.js';
import regularFont from '../src/assets/invoice-fonts/inter-regular.woff';
import boldFont from '../src/assets/invoice-fonts/inter-bold.woff';

const mainHeaders = config.headers[0].headers;
const MAX_BODY_BYTES = 2048;
const STAGING_HOST = 'orbitboard-worker.rajmohan4419.workers.dev';

function protect(response) {
  const headers = new Headers(response.headers);
  for (const {key,value} of mainHeaders) headers.set(key,value);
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

export async function serveInvoices(request, env) {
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
    const handler=createInvoiceHandler({adminClient:()=>admin,loadFonts:async()=>({regular:new Uint8Array(regularFont),bold:new Uint8Array(boldFont)})});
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
  const key=env.VITE_RAZORPAY_KEY_ID || env.RAZORPAY_PUBLIC_KEY || env.RAZORPAY_KEY_ID;
  if(typeof key!=='string'||!/^rzp_(test|live)_[A-Za-z0-9]+$/.test(key)) return json('razorpay_key_unavailable',503);
  return protect(Response.json({key}));
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.hostname!==STAGING_HOST && !['localhost','127.0.0.1'].includes(url.hostname)) return protect(new Response('Staging only',{status:403}));
    if(url.pathname==='/api/invoices') return serveInvoices(request,env);
    if(url.pathname==='/api/downloads') return serveDownloads(request,env);
    if(url.pathname==='/api/entitlement') return serveEntitlement(request,env);
    if(url.pathname==='/api/razorpay-key') return serveRazorpayKey(request,env);
    if (url.pathname === '/api' || url.pathname.startsWith('/api/')) return json('api_migration_pending',503);
    if (/^\/(?:ad-frame|ad-discovery)(?:\.html|\.js)?\/?$/.test(url.pathname)) return protect(new Response('Disabled on staging',{status:404}));
    if (!['GET','HEAD'].includes(request.method)) return protect(new Response('Method not allowed',{status:405}));
    if (url.pathname === '/account' || url.pathname === '/moments' || url.pathname.startsWith('/moments/')) {
      url.pathname='/';
      return protect(await env.ASSETS.fetch(new Request(url,request)));
    }
    return protect(await env.ASSETS.fetch(request));
  }
};
