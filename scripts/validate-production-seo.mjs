// Validate the generated deployment artifacts, not the stale committed sitemap.
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';
import process from 'node:process';

const site = 'https://orbitboard.in';
const root = resolve('dist');
const read = file => readFile(resolve(root, file), 'utf8');
const xml = await read('sitemap.xml');
const urls = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]);
assert(urls.length > 0, 'Sitemap must contain URLs');
assert.equal(new Set(urls).size, urls.length, 'Duplicate sitemap URL');
const config = JSON.parse(await readFile('vercel.json', 'utf8'));
const noindexSlugs = new Set(config.headers.filter(r => r.source.startsWith('/tools/:slug(') && r.headers.some(h => h.key.toLowerCase() === 'x-robots-tag' && /noindex/i.test(h.value))).flatMap(r => r.source.slice('/tools/:slug('.length, -1).split('|')));
const redirects = new Set(config.redirects.filter(r => !r.has).map(r => r.source));
for (const entry of urls) {
  const url = new URL(entry);
  assert.equal(url.origin, site, 'Unexpected sitemap origin: ' + entry);
  assert(!url.search && !url.hash, 'Sitemap query/fragment: ' + entry);
  assert(url.pathname === '/' || !url.pathname.endsWith('/'), 'Trailing slash: ' + entry);
  assert(!redirects.has(url.pathname), 'Redirect in sitemap: ' + entry);
  assert(!/^\/(account|404|market-lab|business|business-portal|moments\/shared)(\/|$)/.test(url.pathname), 'Private or excluded URL: ' + entry);
  assert(!url.pathname.startsWith('/tools/') || !noindexSlugs.has(url.pathname.split('/').pop()), 'Noindex URL in sitemap: ' + entry);
  const file = url.pathname === '/' ? 'index.html' : url.pathname.slice(1) + '/index.html';
  const html = await read(file);
  const links = [...html.matchAll(/<link\b[^>]*\brel=["']canonical["'][^>]*>/gi)];
  assert.equal(links.length, 1, 'Expected one canonical tag: ' + entry);
  assert.equal(links[0][0].match(/\bhref=["']([^"']+)["']/i)?.[1], entry, 'Canonical mismatch: ' + entry);
  assert(!/<meta\b[^>]*\bname=["']robots["'][^>]*\bcontent=["'][^"']*noindex/i.test(html), 'Noindex HTML in sitemap: ' + entry);
}
const robots = await read('robots.txt');
assert(robots.includes('Sitemap: ' + site + '/sitemap.xml'), 'Production sitemap missing from robots.txt');
const notFound = await read('404.html');
assert(/<meta\b[^>]*\bname=["']robots["'][^>]*\bcontent=["'][^"']*noindex/i.test(notFound), '404 must be noindex');
console.log('SEO validation passed for ' + urls.length + ' generated canonical URLs.');
process.exitCode = 0;
