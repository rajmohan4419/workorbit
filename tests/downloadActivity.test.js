import { describe,it,expect,beforeEach,vi } from 'vitest';
import { createFeedbackTask,getFeedbackSnapshot,markNotificationsRead,clearNotificationHistory } from '../src/lib/feedback/taskFeedback';
import { retainDownload,savedDownload,removeSavedDownload,clearSavedDownloads,getSavedDownloads,MAX_SAVED_BYTES,reopenSavedDownload } from '../src/lib/feedback/downloadHistory';
beforeEach(()=>{clearSavedDownloads();clearNotificationHistory();});
const file=(id,owner='a',size=100)=>({id,owner,filename:'test.pdf',mimeType:'application/pdf',toolSlug:'image-to-pdf',blob:{size}});
describe('tab-local activity history',()=>{
  it('records terminal messages once, tracks unread and retains messages after marking read',()=>{
    const action=createFeedbackTask().begin();
    expect(getFeedbackSnapshot().unread).toBe(0);
    action.success('Download started.');action.error();
    expect(getFeedbackSnapshot().history).toHaveLength(1);
    expect(getFeedbackSnapshot().unread).toBe(1);
    markNotificationsRead();
    expect(getFeedbackSnapshot().unread).toBe(0);
    expect(getFeedbackSnapshot().history[0].label).toBe('Download started.');
  });
  it('bounds notification history independently of toast task retention',()=>{
    for(let i=0;i<60;i++)createFeedbackTask().begin().cancel();
    expect(getFeedbackSnapshot().history).toHaveLength(50);
    expect(getFeedbackSnapshot().unread).toBe(50);
    expect(getFeedbackSnapshot().tasks.length).toBeLessThanOrEqual(8);
  });
  it('bounds file copies and rejects access by a different owner',()=>{
    for(let i=0;i<12;i++)retainDownload(file(String(i)));
    expect(getSavedDownloads()).toHaveLength(10);
    expect(savedDownload('0','a')).toBeUndefined();
    expect(savedDownload('11','b')).toBeUndefined();
    removeSavedDownload('11','b');
    expect(savedDownload('11','a')).toBeTruthy();
    removeSavedDownload('11','a');
    expect(savedDownload('11','a')).toBeUndefined();
    expect(retainDownload(file('huge','a',MAX_SAVED_BYTES+1))).toBe(false);
    retainDownload(file('large','a',MAX_SAVED_BYTES));
    expect(getSavedDownloads()).toHaveLength(1);
    clearSavedDownloads();
    expect(getSavedDownloads()).toHaveLength(0);
  });
  it('reopens the saved copy using preview event, never direct download',()=>{
    const dispatchEvent=vi.fn(()=>false);
    vi.stubGlobal('window',{dispatchEvent});
    try {
      retainDownload(file('saved'));
      expect(reopenSavedDownload('saved','b')).toBe(false);
      expect(reopenSavedDownload('saved','a')).toBe(true);
      expect(dispatchEvent).toHaveBeenCalledOnce();
      const event=dispatchEvent.mock.calls[0][0];
      expect(event.type).toBe('orbitboard:preview-download');
      expect(event.detail.savedId).toBe('saved');
      expect(event.detail.requestId).toBeUndefined();
    } finally {vi.unstubAllGlobals();}
  });
});
