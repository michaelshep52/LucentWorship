import { MAX_OFFICE_FILE_BYTES } from './office-archive.js';

/** No Google connection or file transmission. Each browser parse has an isolated time budget. */
export async function inspectOfficeSongFile(file) {
  if (file.size > MAX_OFFICE_FILE_BYTES) throw Error(`${file.name}: choose an export no larger than 20 MiB.`);
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (typeof window === 'undefined') {
    const { inspectOfficeSongBytes } = await import('./office-song-import-core.js');
    return inspectOfficeSongBytes(bytes, file.name);
  }
  if (typeof Worker === 'undefined') throw Error('Update your browser or use the desktop app to inspect Office exports safely.');
  return new Promise((resolve, reject) => {
    let worker, timer;
    const done = (error, result) => { clearTimeout(timer); worker?.terminate(); error ? reject(error) : resolve(result); };
    try {
      worker = new Worker(new URL('./office-song-import-worker.js', import.meta.url), { type: 'module' });
      worker.onmessage = event => event.data?.ok ? done(null, event.data.result) : done(Error(event.data?.error || 'This export could not be read.'));
      worker.onerror = () => done(Error('Office inspection failed. Your saved library was not changed.'));
      timer = setTimeout(() => done(Error('This export took too long to inspect. Export a smaller document or deck.')), 15000);
      worker.postMessage({ bytes, fileName: file.name }, [bytes.buffer]);
    } catch { done(Error('Office inspection could not start. Update the app or browser and retry.')); }
  });
}
