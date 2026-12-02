import { isMeteredDocument } from './monetization/documentFormat.js';

// Free outputs only. Paid document handoff must remain in its authorization flow.
export async function shareGeneratedFile(blob, filename, browser = globalThis.navigator) {
  if (!blob || !blob.size || !filename || isMeteredDocument(filename, blob.type)) {
    return 'unavailable';
  }
  if (typeof browser?.share !== 'function' || typeof browser?.canShare !== 'function' || typeof File === 'undefined') {
    return 'unsupported';
  }
  try {
    const file = new File([blob], filename, { type: blob.type || 'application/octet-stream' });
    const payload = { files: [file] };
    if (!browser.canShare(payload)) return 'unsupported';
    // Invoke directly within the user's click; no upload, URL or async preparation.
    await browser.share(payload);
    return 'shared';
  } catch (error) {
    return error?.name === 'AbortError' ? 'cancelled' : 'failed';
  }
}
