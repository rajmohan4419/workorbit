import { describe,it,expect } from 'vitest';
import { CLOUD_STORAGE_PROVIDERS } from '../src/lib/cloudStorageProviders';
describe('cloud storage destinations',()=>{
  it('offers all nine providers using unique HTTPS links',()=>{
    expect(CLOUD_STORAGE_PROVIDERS.map(p=>p.id)).toEqual(['google','onedrive','dropbox','icloud','proton','pcloud','sync','idrive','box']);
    expect(new Set(CLOUD_STORAGE_PROVIDERS.map(p=>p.url)).size).toBe(9);
    for(const p of CLOUD_STORAGE_PROVIDERS){
      const url=new URL(p.url);
      expect(url.protocol).toBe('https:');
      expect(url.username+url.password).toBe('');
    }
  });
});
