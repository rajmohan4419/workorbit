import { describe,it,expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
const script=readFileSync('public/widgets/calculator.js','utf8');
const html=readFileSync('public/widgets/index.html','utf8');
const config=JSON.parse(readFileSync('vercel.json','utf8'));
function open(tool){
 const dom=new JSDOM(html,{url:'https://orbitboard.in/widgets/index.html?tool='+encodeURIComponent(tool),runScripts:'outside-only'});
 dom.window.eval(script);
 return dom;
}
describe('standalone widget contracts',()=>{
 for(const [tool,expected] of [['emi','21,695'],['percentage','18,000'],['gst','180'],['area-converter','43,560'],['temperature-converter','77']]){
  it('renders '+tool,()=>{const dom=open(tool);try{expect(dom.window.document.querySelector('.results').textContent).toContain(expected);expect(dom.window.document.querySelector('footer').textContent).toContain('OrbitBoard');}finally{dom.window.close();}});
 }
 it('rejects unlisted tools and prototype names',()=>{const dom=open('constructor');try{expect(dom.window.document.querySelector('h1').textContent).toBe('Widget unavailable');}finally{dom.window.close();}});
 it('updates when an input changes',()=>{const dom=open('percentage');try{const input=dom.window.document.getElementById('amount');input.value='200';input.dispatchEvent(new dom.window.Event('input'));expect(dom.window.document.querySelector('.result strong').textContent).toBe('36');}finally{dom.window.close();}});
 it('isolates widget policy without opening ordinary application pages to framing',()=>{
  const widget=config.headers.find(h=>h.source==='/widgets/:path*');
  const policy=widget.headers.find(h=>h.key==='Content-Security-Policy').value;
  expect(policy).toContain("connect-src 'none'");
  expect(policy).toContain('frame-ancestors https:');
  expect(policy).not.toContain('allow-same-origin');
  expect(config.headers[0].headers.find(h=>h.key==='X-Frame-Options').value).toBe('SAMEORIGIN');
  expect(config.headers[0].headers.find(h=>h.key==='Content-Security-Policy').value).toContain("frame-ancestors 'self'");
 });
});
