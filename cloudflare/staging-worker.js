import config from '../vercel.json';

// Deliberately staging-only: no credentials, payment processing or production routes.
const mainHeaders = config.headers[0].headers;
function protect(response) {
  const headers = new Headers(response.headers);
  for (const {key,value} of mainHeaders) headers.set(key,value);
  headers.set('X-Robots-Tag','noindex, nofollow');
  headers.set('Cache-Control','no-store');
  return new Response(response.body,{status:response.status,statusText:response.statusText,headers});
}
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (!url.hostname.endsWith('.workers.dev') && !['localhost','127.0.0.1'].includes(url.hostname)) return protect(new Response('Staging only',{status:403}));
    if (url.pathname === '/api' || url.pathname.startsWith('/api/')) {
      return protect(Response.json({error:'API migration pending; staging cannot process payments or downloads'},{status:503}));
    }
    if (/^\/(?:ad-frame|ad-discovery)(?:\.html|\.js)?\/?$/.test(url.pathname)) return protect(new Response('Disabled on staging',{status:404}));
    if (!['GET','HEAD'].includes(request.method)) return protect(new Response('Method not allowed',{status:405}));
    if (url.pathname === '/account' || url.pathname === '/moments' || url.pathname.startsWith('/moments/')) {
      url.pathname='/';
      return protect(await env.ASSETS.fetch(new Request(url,request)));
    }
    return protect(await env.ASSETS.fetch(request));
  }
};
