import { describe,it,expect } from 'vitest';
import { IMAGE_CONVERTER_SOURCES as sources,validateImageSource } from '../src/lib/imageSourceValidation';
const jpeg=[255,216,255,224];
const png=[137,80,78,71,13,10,26,10];
const webp=[82,73,70,70,8,0,0,0,87,69,66,80,86,80,56,32];
const file=(name,type,bytes)=>({name,type,size:bytes.length,slice:()=>({arrayBuffer:async()=>Uint8Array.from(bytes).buffer})});
describe('image converter source validation',()=>{
  it('accepts only the source format selected by each converter',async()=>{
    for(const [slug,name,mime,bytes] of [['webp-to-jpg','a.webp','image/webp',webp],['png-to-jpg','a.png','image/png',png],['jpg-to-png','a.jpeg','image/jpeg',jpeg]]) {
      expect(await validateImageSource(file(name,mime,bytes),sources[slug])).toBeNull();
    }
    expect(await validateImageSource(file('a.jpg','image/jpeg',jpeg),sources['webp-to-jpg'])).toContain('only accepts WebP');
  });
  it('rejects renamed files, mismatched MIME and empty files',async()=>{
    expect(await validateImageSource(file('fake.webp','image/webp',jpeg),sources['webp-to-jpg'])).toBeTruthy();
    expect(await validateImageSource(file('a.jpg','image/webp',webp),sources['webp-to-jpg'])).toBeTruthy();
    expect(await validateImageSource(file('a.webp','image/webp',[]),sources['webp-to-jpg'])).toBeTruthy();
  });
  it('checks actual bytes when the browser provides no specific MIME',async()=>{
    expect(await validateImageSource(file('a.WEBP','',webp),sources['webp-to-jpg'])).toBeNull();
    expect(await validateImageSource(file('a.webp','application/octet-stream',png),sources['webp-to-jpg'])).toBeTruthy();
  });
});
