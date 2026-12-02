import { describe, expect, it, vi } from 'vitest';
import { shareGeneratedFile } from '../src/lib/shareGeneratedFile';

describe('generated file sharing', () => {
  const gif = () => new Blob(['GIF89a'], {type:'image/gif'});
  const browser = () => ({canShare:vi.fn(() => true),share:vi.fn(async () => {})});
  it('hands the real GIF file to native sharing without sending a page link', async () => {
    const nav = browser();
    expect(await shareGeneratedFile(gif(),'orbitboard-video-to-gif.gif',nav)).toBe('shared');
    const payload = nav.share.mock.calls[0][0];
    expect(payload.files[0].name).toBe('orbitboard-video-to-gif.gif');
    expect(payload.files[0].type).toBe('image/gif');
    expect(payload.files[0].size).toBe(gif().size);
    expect(payload.url).toBeUndefined();
  });
  it('handles unsupported browsers without uploading or opening a share link', async () => {
    expect(await shareGeneratedFile(gif(),'image.gif',{})).toBe('unsupported');
    const nav = browser();
    nav.canShare.mockReturnValue(false);
    expect(await shareGeneratedFile(gif(),'image.gif',nav)).toBe('unsupported');
    expect(nav.share).not.toHaveBeenCalled();
  });
  it('distinguishes cancellation and failures', async () => {
    const nav = browser();
    nav.share.mockRejectedValueOnce(Object.assign(new Error(),{name:'AbortError'}));
    expect(await shareGeneratedFile(gif(),'image.gif',nav)).toBe('cancelled');
    nav.share.mockRejectedValueOnce(new Error('failure'));
    expect(await shareGeneratedFile(gif(),'image.gif',nav)).toBe('failed');
  });
  it('blocks metered files and empty results', async () => {
    const nav = browser();
    expect(await shareGeneratedFile(new Blob(['pdf'],{type:'application/pdf'}),'report.bin',nav)).toBe('unavailable');
    expect(await shareGeneratedFile(gif(),'report.xlsx',nav)).toBe('unavailable');
    expect(await shareGeneratedFile(new Blob([]),'empty.gif',nav)).toBe('unavailable');
    expect(nav.share).not.toHaveBeenCalled();
  });
});
