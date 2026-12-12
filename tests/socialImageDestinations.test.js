import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { SOCIAL_IMAGE_DESTINATIONS } from '../src/lib/socialImageDestinations';

describe('image preview social sharing', () => {
  it('offers only the five explicit provider-owned HTTPS destinations without image data', () => {
    expect(SOCIAL_IMAGE_DESTINATIONS.map(p => [p.name,new URL(p.url).hostname])).toEqual([
      ['WhatsApp','web.whatsapp.com'],['X / Twitter','x.com'],['LinkedIn','www.linkedin.com'],
      ['Facebook','www.facebook.com'],['Telegram','web.telegram.org']
    ]);
    for (const p of SOCIAL_IMAGE_DESTINATIONS) {
      const u = new URL(p.url);
      expect(u.protocol).toBe('https:');
      expect(u.search + u.hash + u.username + u.password).toBe('');
    }
  });
  it('keeps social destinations inside unmetered image preview, with safe new tabs and native sharing', () => {
    const source=readFileSync(new URL('../src/components/tools/PreviewModal.jsx',import.meta.url),'utf8');
    expect(source).toContain('isImage && !metered && socialBlob===blob');
    expect(source).toContain('href={platform.url} target="_blank" rel="noopener noreferrer"');
    expect(source).toContain('label="Share via device apps"');
    expect(source).toContain('Copy image only copies a still frame');
  });
});
