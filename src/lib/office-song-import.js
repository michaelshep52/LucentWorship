import { MAX_OFFICE_FILE_BYTES } from './office-archive.js';

/** No Google connection or file transmission. Each browser parse has an isolated time budget. */
/** @param {any} file @param {{bytes?:Uint8Array,signal?:AbortSignal}} options */
export async function inspectOfficeSongFile(file, { bytes: supplied, signal } = {}) {
  if (file.size > MAX_OFFICE_FILE_BYTES) throw Error(`${file.name}: choose an export no larger than 20 MiB.`);
  if(signal?.aborted)throw new DOMException('Import inspection cancelled.','AbortError');
  const bytes = supplied || new Uint8Array(await file.arrayBuffer());
  if(signal?.aborted)throw new DOMException('Import inspection cancelled.','AbortError');
  if (typeof window === 'undefined') {
    const { inspectOfficeSongBytes } = await import('./office-song-import-core.js');
    const {recoverOfficeVisuals}=await import('./office-visual-recovery.js');return recoverOfficeVisuals(bytes,inspectOfficeSongBytes(bytes, file.name));
  }
  if (typeof Worker === 'undefined') throw Error('Update your browser or use the desktop app to inspect Office exports safely.');
  return new Promise((resolve, reject) => {
    let worker, timer;
    const cancel=()=>done(new DOMException('Import inspection cancelled.','AbortError'));
    const done = (error, result) => { clearTimeout(timer); signal?.removeEventListener('abort',cancel);worker?.terminate(); error ? reject(error) : resolve(result); };
    try {
      worker = new Worker(new URL('./office-song-import-worker.js', import.meta.url), { type: 'module' });
      worker.onmessage = event => event.data?.ok ? done(null, event.data.result) : done(Error(event.data?.error || 'This export could not be read.'));
      worker.onerror = () => done(Error('Office inspection failed. Your saved library was not changed.'));
      timer = setTimeout(() => done(Error('This export took too long to inspect. Export a smaller document or deck.')), 15000);
      signal?.addEventListener('abort',cancel,{once:true});
      worker.postMessage({ bytes, fileName: file.name }, [bytes.buffer]);
    } catch { done(Error('Office inspection could not start. Update the app or browser and retry.')); }
  });
}
