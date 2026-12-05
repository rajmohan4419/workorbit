import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { JSDOM } from 'jsdom';
import variants from '../src/data/toolVariants.json';
const read = slug => new JSDOM(fs.readFileSync('dist/tools/'+slug+'/index.html','utf8')).window.document;
describe('SEO build release contract',()=>{
  it('retains exactly 28 variants and publishes actual root content and editorial metadata',()=>{
    expect(variants).toHaveLength(28);
    for(const slug of ['image-resizer','emi','hsn-sac-search','gratuity-calculator','fd-maturity-calculator','income-tax-india']){
      const doc=read(slug);
      expect(doc.querySelector('#root h1')?.textContent.trim().length).toBeGreaterThan(5);
      expect(doc.querySelector('#root h3')).not.toBeNull();
      expect(doc.querySelector('meta[name="description"]').content.length).toBeGreaterThan(30);
    }
  });
  it('links every EMI scenario from the main calculator and prerenders unique yearly schedules',()=>{
    const emi=variants.filter(v=>v.baseToolSlug==='emi');
    const parent=read('emi');
    const tables=new Set();
    for(const v of emi){
      expect(parent.querySelector('#root a[href="/tools/'+v.slug+'"]')).not.toBeNull();
      const doc=read(v.slug);
      expect(doc.querySelector('#root a[href="/tools/emi"]')).not.toBeNull();
      const table=doc.querySelector('#root table');
      expect(table.querySelectorAll('tbody tr')).toHaveLength(v.params.tenureYears);
      tables.add(table.textContent);
      expect(doc.querySelector('link[rel="canonical"]').href).toBe(v.canonicalUrl);
      expect(doc.querySelectorAll('#root table')).toHaveLength(2);
    }
    expect(tables.size).toBe(16);
  });
});
