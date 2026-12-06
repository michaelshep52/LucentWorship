import { inspectOfficeSongBytes } from './office-song-import-core.js';
self.onmessage = event => {
  try { self.postMessage({ ok: true, result: inspectOfficeSongBytes(event.data.bytes, event.data.fileName) }); }
  catch (error) { self.postMessage({ ok: false, error: error.message || 'The Office export could not be read safely.' }); }
};
