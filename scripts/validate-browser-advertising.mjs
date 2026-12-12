// Real Chromium, local build fixtures only. Every external request is intercepted.
import { readFile } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
import process from 'node:process';

const { chromium } = await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href);
const config = JSON.parse(await readFile('vercel.json','utf8'));
const headers = Object.fromEntries(config.headers[0].headers.map(h=>[h.key,h.value]));
const adRule=config.headers.find(r=>r.has?.some(h=>h.type==='host'&&h.value==='ads.orbitboard.in')&&r.source.startsWith('/:frame('));
const adHeaders=Object.fromEntries(adRule.headers.map(h=>[h.key,h.value]));
const root=resolve('dist');
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.woff':'font/woff','.woff2':'font/woff2','.webp':'image/webp','.jpg':'image/jpeg'};
const browser=await chromium.launch({headless:true});
try {
  const context=await browser.newContext({viewport:{width:1440,height:1000},serviceWorkers:'block'});
  const vendorRequests=[];
  await context.route('**/*',async route=>{
    const url=new URL(route.request().url());
    if(url.origin==='https://acscdn.com'){
      vendorRequests.push(url.pathname);
      return route.fulfill({status:200,contentType:'text/javascript',body:'window.aclib={runBanner(){document.querySelector("#orbitboard-ad-banner").dataset.fixture="loaded"}};'});
    }
    if(!['https://orbitboard.in','https://ads.orbitboard.in'].includes(url.origin))return route.abort();
    if(route.request().method()!=='GET'&&route.request().method()!=='HEAD')return route.abort();
    if(url.pathname.startsWith('/api/'))return route.fulfill({status:401,contentType:'application/json',body:'{"error":"fixture_unauthenticated"}'});
    const rel=url.pathname==='/'||url.pathname==='/account'?'index.html':url.pathname==='/ad-frame'?'ad-frame.html':extname(url.pathname)?url.pathname.slice(1):url.pathname.replace(/^\//,'').replace(/\/$/,'')+'/index.html';
    const file=resolve(root,rel);
    if(!file.startsWith(root+sep))return route.abort();
    try{
      return await route.fulfill({status:200,headers:url.hostname==='ads.orbitboard.in'?adHeaders:headers,contentType:mime[extname(file)]||'application/octet-stream',body:await readFile(file)});
    }catch{return route.fulfill({status:404,body:'not found'});}
  });
  const page=await context.newPage();
  await page.addInitScript(()=>{
    if(location.origin==='https://orbitboard.in'){
      window.__cspViolations=[];
      document.addEventListener('securitypolicyviolation',e=>window.__cspViolations.push({directive:e.effectiveDirective,blocked:e.blockedURI}));
    }
  });
  await page.goto('https://orbitboard.in/tools/percentage');
  await page.getByRole('button',{name:'Essential Only',exact:true}).click();
  await page.waitForFunction(()=>localStorage.getItem('orbitboard:cookie-consent')==='essential');
  assert.equal(await page.locator('iframe[title="Isolated advertising"]').count(),0);
  assert.equal(vendorRequests.length,0);
  assert(await page.evaluate(()=>Array.isArray(window.dataLayer)), 'Consent initializer must run');
  await page.evaluate(()=>{localStorage.setItem('orbitboard:cookie-consent','granted');window.dispatchEvent(new Event('orbitboard:cookie-consent-changed'));});
  const iframe=page.locator('iframe[title="Isolated advertising"]');
  await iframe.waitFor({state:'attached'});
  assert.equal(await iframe.getAttribute('sandbox'),'allow-scripts allow-same-origin');
  assert.equal(await iframe.getAttribute('referrerpolicy'),'no-referrer');
  assert((await iframe.getAttribute('src')).startsWith('https://ads.orbitboard.in/ad-frame'));
  await iframe.scrollIntoViewIfNeeded();
  await page.frameLocator('iframe[title="Isolated advertising"]').locator('[data-fixture="loaded"]').waitFor();
  assert(vendorRequests.includes('/script/aclib.js'),'Mock vendor script must load only in isolated frame');
  await page.evaluate(()=>{localStorage.setItem('orbitboard:cookie-consent','essential');window.dispatchEvent(new Event('orbitboard:cookie-consent-changed'));});
  await iframe.waitFor({state:'detached'});
  const violations=await page.evaluate(()=>window.__cspViolations.filter(x=>x.blocked==='inline'&&x.directive.startsWith('script-src')));
  assert.equal(violations.length,0,'Unexpected blocked executable inline script');
  console.log('Chromium fixture checks passed: consent, iframe isolation, CSP initialization, consent revocation. No external requests sent.');
  await context.close();
}finally{await browser.close();}
