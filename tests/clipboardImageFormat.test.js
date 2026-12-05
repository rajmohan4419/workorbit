import { describe,it,expect,vi } from 'vitest';
import { clipboardImageFormat,clipboardImageLabel,copyGeneratedImage } from '../src/lib/copyGeneratedImage';
describe('clipboard image format',()=>{
  it('uses PNG only when the native image type is unsupported',()=>{
    expect(clipboardImageLabel('image/jpeg',{supports:()=>false})).toBe('PNG');
    expect(clipboardImageFormat('image/webp',{})).toBe('image/png');
    expect(clipboardImageLabel('image/jpeg',{supports:()=>true})).toBe('JPG');
  });
  it('writes original JPEG bytes when supported',async()=>{
    class Item { static supports(type){return type==='image/jpeg';} constructor(data){this.data=data;} }
    const blob=new Blob(['jpeg bytes'],{type:'image/jpeg'});
    const write=vi.fn(async items=>{expect(await items[0].data['image/jpeg']).toBe(blob);});
    expect(await copyGeneratedImage(blob,{clipboard:{write}},Item)).toBe('copied');
    expect(write).toHaveBeenCalledOnce();
  });
});
